<!-- Created by Yanjunhui -->
# Security policy

English | [简体中文](SECURITY.zh-CN.md)

## Reporting

Report vulnerabilities privately through [GitHub private vulnerability reporting](https://github.com/yanjunhui/ChatGPT_Tunnel_Console/security/advisories/new). Include the affected version, a minimal synthetic reproduction, expected/actual behavior and impact. Do not post credentials, private configuration or exploitable details in public issues. Response times are best effort; this project has no contracted security SLA.

The latest code on `main` is maintained. Older releases do not have a separate backport commitment. A successful scan is evidence about the scanned revision and current advisory database, not a guarantee that the software has no vulnerabilities.

## Trust model and intended capabilities

This is a remote-administration tool for a trusted operator, not a multi-tenant restricted shell:

- OpenAI Tunnel authenticates access to the MCP service. The stdio worker has no independent authentication layer and must not be exposed through another public transport.
- All authorized callers share profiles, filesystem access and named sessions. The application deliberately has no roles, command approvals, allow/deny lists, path sandbox or daily quota. Tool annotations are metadata, not permission enforcement.
- Commands run with the SSH account's OS permissions. The bundled development account has passwordless sudo. Mounting a host directory into `/workspace` grants access to those host files.
- SSH target host keys are currently **not verified**. Tunnel authentication does not protect against impersonation of an external SSH target. Use trusted, controlled target networks; do not claim verified target identity.
- Credentials are referenced through environment variables or private files. Initialization persists them as files with mode 0600. These files are not encrypted by the application; protect the host, backups and Docker volumes.
- Cancellation closes SSH; it does not guarantee detached processes stop. Explicitly inspect and terminate known child processes where required.

These documented capabilities are intentional. Unexpected credential disclosure, incorrect isolation between deployments, unintended file corruption and behavior outside the stated contracts are reportable defects. Do not weaken host protections or broaden a deployment's access to reproduce an issue.

## Operational precautions

Use one tunnel instance per tunnel ID and runtime credentials scoped to that tunnel. Keep health listeners on loopback and do not publish SSH/MCP container ports. Preserve configuration and volume backups before changes. Use dedicated working directories and separate accounts/tunnels for different trust domains.

Keep Go and dependencies patched; run `make vuln` and review dependency-update PRs. Never commit `data/`, `init-input/`, `secrets/`, `.env*` files other than the placeholder example, private keys, workspace files or raw acceptance evidence. Repository scans must use redacted output. Rotate exposed credentials through the issuing service; deleting a committed secret does not remove it from history.

## Desktop access scope

Native desktop and VNC are independently and explicitly enabled per SSH profile. The native path uses the target account’s X11 access; the optional VNC service shares the same display. The bundled X server has no TCP listener; its Unix socket is shared only with the optional sidecar. Local processes in either container can access this trusted desktop. Stopping VNC does not revoke native desktop access. Screenshots can expose signed-in sessions, private files or application credentials, and input can perform actions allowed by the desktop account. Callers share that desktop; serialized tool calls do not provide tenant isolation or exclude other VNC clients. Read-only annotations do not redact screen content.

The bundled desktop uses None authentication on loopback only, reached through SSH forwarding, with no published VNC port. Classic VncAuth's eight-byte password authentication does not replace encryption. SSH encrypts traffic only to the SSH host; if VNC is on another LAN host, that final segment is unencrypted. VNC TLS/VeNCrypt is unsupported, and the existing lack of SSH host-key verification still applies.

Cancellation or network errors may follow partially delivered input. Releases are best effort and operations are not retried automatically. Inspect a fresh screenshot and verify results; successful input writes do not establish completion of a business operation.

The optional [browser desktop handoff](docs/browser-desktop.md) creates a temporary public HTTPS endpoint through Cloudflare. Opt in only on a dedicated SSH account, keep the link private, and approve only an owner-supplied request number. No raw VNC or X11 port is published, and the browser profile remains private on the SSH host.
