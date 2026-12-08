// Created by Yanjunhui
package server

import (
	"github.com/modelcontextprotocol/go-sdk/mcp"
	"github.com/yanjunhui/ChatGPT_Tunnel_Console/internal/remote"
)

func registerBrowserDesktop(s *mcp.Server, manager *remote.Manager) {
	bind(s, "browser-desktop-open", "Open a temporary HTTPS handoff to a private Linux browser desktop. Only after an explicit owner request, return the link privately. The link alone never grants desktop access. Requires an opted-in profile and remote helper.", false, manager.BrowserDesktopOpen)
	bind(s, "browser-desktop-approve", "Approve a browser request number only when the owner supplies it from their temporary handoff page. It expires after two minutes, belongs to that browser, and is used once. Never approve site passwords or account verification codes.", false, manager.BrowserDesktopApprove)
	bind(s, "browser-desktop-status", "Check a browser desktop handoff without inspecting the desktop or browser content.", true, manager.BrowserDesktopStatus)
	bind(s, "browser-desktop-close", "Close the specified temporary handoff and disconnect its viewer while preserving the private desktop and browser profile.", false, manager.BrowserDesktopClose)
}
