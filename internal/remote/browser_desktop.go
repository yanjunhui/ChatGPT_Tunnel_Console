// Created by Yanjunhui
package remote

import (
	"context"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
)

var (
	browserHandoffID   = regexp.MustCompile(`^[a-f0-9]{24}$`)
	browserHandoffCode = regexp.MustCompile(`^[A-F0-9]{10}$`)
	browserHandoffURL  = regexp.MustCompile(`^https://[a-z0-9][a-z0-9-]*[.]trycloudflare[.]com/$`)
)

type BrowserDesktopOpenInput struct {
	Profile string `json:"profile,omitempty" jsonschema:"Opt-in SSH profile; omit for default"`
	Minutes int    `json:"minutes,omitempty" jsonschema:"Lifetime 1–60 minutes; zero uses 30"`
}

type BrowserDesktopInput struct {
	Profile string `json:"profile,omitempty"`
	ID      string `json:"id" jsonschema:"Handoff identifier returned by browser-desktop-open"`
}

type BrowserDesktopApproval struct {
	BrowserDesktopInput
	Code string `json:"code" jsonschema:"One-time browser request number shown to the owner; never an account password or verification code"`
}

type BrowserDesktopResult struct {
	ID             string `json:"id"`
	URL            string `json:"url,omitempty"`
	Status         string `json:"status"`
	CodeTTLSeconds int    `json:"code_ttl_seconds,omitempty"`
}

func (m *Manager) BrowserDesktopOpen(ctx context.Context, in BrowserDesktopOpenInput) (BrowserDesktopResult, error) {
	minutes := in.Minutes
	if minutes == 0 {
		minutes = 30
	}
	if minutes < 1 || minutes > 60 {
		return BrowserDesktopResult{}, fmt.Errorf("minutes must be 1..60")
	}
	return m.browserDesktop(ctx, in.Profile, fmt.Sprintf("open %d", minutes), "", "")
}

func (m *Manager) BrowserDesktopApprove(ctx context.Context, in BrowserDesktopApproval) (BrowserDesktopResult, error) {
	if !browserHandoffCode.MatchString(in.Code) {
		return BrowserDesktopResult{}, fmt.Errorf("invalid browser request number")
	}
	return m.browserDesktopWithID(ctx, in.BrowserDesktopInput, "approve", in.Code+"\n")
}

func (m *Manager) BrowserDesktopStatus(ctx context.Context, in BrowserDesktopInput) (BrowserDesktopResult, error) {
	return m.browserDesktopWithID(ctx, in, "status", "")
}

func (m *Manager) BrowserDesktopClose(ctx context.Context, in BrowserDesktopInput) (BrowserDesktopResult, error) {
	return m.browserDesktopWithID(ctx, in, "close", "")
}

func (m *Manager) browserDesktopWithID(ctx context.Context, in BrowserDesktopInput, action, stdin string) (BrowserDesktopResult, error) {
	if !browserHandoffID.MatchString(in.ID) {
		return BrowserDesktopResult{}, fmt.Errorf("invalid handoff identifier")
	}
	return m.browserDesktop(ctx, in.Profile, action+" "+in.ID, stdin, in.ID)
}

func (m *Manager) browserDesktop(ctx context.Context, profile, action, stdin, wantID string) (BrowserDesktopResult, error) {
	_, p, err := m.config.Profile(profile)
	if err != nil {
		return BrowserDesktopResult{}, err
	}
	if !p.BrowserDesktop {
		return BrowserDesktopResult{}, fmt.Errorf("browser_desktop is disabled on this profile")
	}
	// Only fixed verbs and validated ASCII arguments reach the shell; the code goes to stdin.
	// 远端只接收固定动词和已校验参数，接管编号通过标准输入传入。
	seconds := 165
	res, err := m.Run(ctx, CommandInput{Profile: profile, Command: "exec tunnel-console-browser-desktop " + action, Stdin: stdin, TimeoutSeconds: &seconds})
	if err != nil {
		return BrowserDesktopResult{}, err
	}
	if res.Error != "" {
		detail := strings.TrimSpace(res.Stderr.Text)
		if detail != "" {
			return BrowserDesktopResult{}, fmt.Errorf("browser desktop helper: %s", detail)
		}
		return BrowserDesktopResult{}, fmt.Errorf("browser desktop helper did not complete: %s", res.Error)
	}
	return parseBrowserDesktopResult(res.Stdout.Text, wantID)
}

func parseBrowserDesktopResult(raw, wantID string) (BrowserDesktopResult, error) {
	var out BrowserDesktopResult
	if json.Unmarshal([]byte(raw), &out) != nil || !browserHandoffID.MatchString(out.ID) || (wantID != "" && wantID != out.ID) {
		return BrowserDesktopResult{}, fmt.Errorf("invalid response from browser desktop helper")
	}
	switch out.Status {
	case "awaiting", "approved", "connected", "disconnected", "closed", "failed", "busy", "starting":
	default:
		return BrowserDesktopResult{}, fmt.Errorf("invalid browser desktop status")
	}
	if wantID == "" {
		if out.Status != "awaiting" || !browserHandoffURL.MatchString(out.URL) || out.CodeTTLSeconds != 120 {
			return BrowserDesktopResult{}, fmt.Errorf("invalid temporary browser desktop URL or expiration")
		}
	} else if out.URL != "" || out.CodeTTLSeconds != 0 {
		return BrowserDesktopResult{}, fmt.Errorf("unexpected browser desktop URL or expiration")
	}
	return out, nil
}
