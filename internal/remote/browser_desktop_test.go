// Created by Yanjunhui
package remote

import (
	"context"
	"strings"
	"testing"

	"github.com/yanjunhui/ChatGPT_Tunnel_Console/internal/config"
)

const handoffTestID = "000000000000000000000002"

func TestBrowserDesktopResponse(t *testing.T) {
	good := `{"id":"` + handoffTestID + `","url":"https://lease.trycloudflare.com/","status":"awaiting","code_ttl_seconds":120}`
	for _, tt := range []struct {
		name, raw, id string
		ok            bool
	}{
		{"open", good, "", true},
		{"wrong host", strings.Replace(good, "lease.trycloudflare.com", "lease.trycloudflare.com.example.test", 1), "", false},
		{"http", strings.Replace(good, "https://", "http://", 1), "", false},
		{"wrong TTL", strings.Replace(good, ":120", ":121", 1), "", false},
		{"return URL with approval", good, handoffTestID, false},
		{"close", `{"id":"` + handoffTestID + `","status":"closed"}`, handoffTestID, true},
		{"wrong handoff", `{"id":"` + handoffTestID + `","status":"closed"}`, "000000000000000000000001", false},
	} {
		t.Run(tt.name, func(t *testing.T) {
			_, err := parseBrowserDesktopResult(tt.raw, tt.id)
			if (err == nil) != tt.ok {
				t.Fatalf("accepted=%v; error=%v", err == nil, err)
			}
		})
	}
}

func TestBrowserDesktopRequiresOptInAndValidInputs(t *testing.T) {
	m := New(&config.Config{DefaultProfile: "local", Profiles: map[string]config.Profile{"local": {}}})
	defer m.Close()
	ctx := context.Background()
	if _, err := m.BrowserDesktopOpen(ctx, BrowserDesktopOpenInput{}); err == nil || !strings.Contains(err.Error(), "disabled") {
		t.Fatalf("expected opt-in before SSH: %v", err)
	}
	if _, err := m.BrowserDesktopOpen(ctx, BrowserDesktopOpenInput{Minutes: 61}); err == nil {
		t.Fatal("accepted excessive TTL")
	}
	if _, err := m.BrowserDesktopStatus(ctx, BrowserDesktopInput{ID: ";exit"}); err == nil {
		t.Fatal("accepted non-ID argument")
	}
	if _, err := m.BrowserDesktopApprove(ctx, BrowserDesktopApproval{Code: "malformed"}); err == nil {
		t.Fatal("accepted invalid code")
	}
}
