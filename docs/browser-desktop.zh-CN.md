<!-- Created by Yanjunhui -->
# 按需接管浏览器桌面

[English](browser-desktop.md) | 简体中文

用户可在自己的浏览器中接管隔离的 Linux 桌面。接管窗口关闭后，SSH 主机上的 Chromium 独立资料仍然保留。它与原生 `desktop-*` 工具和可选 VNC 辅助服务相互独立。该功能不新增任何入站 SSH、VNC 或 X11 端口。

## 显式启用

在所需 SSH 配置表下设置 `browser_desktop = true`（不是嵌套的 `desktop` 或 `vnc` 表），再重启 MCP。默认关闭。使用项目自带容器时，在 Docker 宿主机准备经过校验、架构匹配的 Linux `cloudflared` 可执行文件，传入其绝对路径。

```sh
export TUNNEL_CONSOLE_CLOUDFLARED=/absolute/path/to/cloudflared
docker compose -f compose.yaml -f compose.desktop.yaml -f compose.browser-desktop.yaml up -d --build
```

使用已有的 Debian 兼容 SSH 主机时，请安装 Chromium 或 Chrome、TigerVNC 的 `Xvnc`、`xauth`、`xdpyinfo`、`xfwm4`、`websockify`、位于 `/usr/share/novnc` 的 noVNC、`cloudflared`、Node.js、Python 3 及辅助脚本所用的常规 shell 工具。审核后成对部署脚本与 JS 文件，让 SSH 账号的非登录 PATH 可以执行 `tunnel-console-browser-desktop`。它不需要 root，状态保存在用户目录或 `XDG_STATE_HOME`；不复用正在使用的普通桌面。

## 交接桌面

1. 用户提出请求后调用 `browser-desktop-open`（默认 30 分钟，最长 60 分钟），私下把返回的 HTTPS 地址发给他。打开链接本身不会放行。
2. 用户打开链接，将页面显示的接管编号发回同一私聊，并保持标签页。编号只对发起请求的浏览器有效，两分钟后刷新。它不是网站密码、双因素验证码或访问链接的凭证。
3. 用接管 ID 和用户刚给的编号调用 `browser-desktop-approve`。页面会自动进入 noVNC。使用 `browser-desktop-status` 检查连接状态，无须查看桌面内容。同一时刻只允许一个浏览器接入；连接成功后编号作废，重连须换号。
4. 用完调用 `browser-desktop-close`；超过时限也会关入口，不会停掉桌面或给网站登出。登录网站由用户在原网站亲自输入凭据。如想保留会话，只关闭接管页面，不要退出网站账号。

## 信任边界和限制

只有短期 HTTPS 入口对公网开放。未获批准时，公网入口不会提供桌面页面，也不会升级 WebSocket。X11/RFB 和 noVNC 后端走本地 Unix socket；只有临时网关监听回环，由 Cloudflare Quick Tunnel 出站接入。HTTPS 在第三方服务处终止；Quick Tunnel 不承诺生产可用性。不会创建固定域名。DNS 生效延迟或 429 限流时明确报错，不发布未经验证的地址，也不改走其他入口。

可以访问这个 MCP 部署的调用者，本来就拥有所配置 SSH 账号的操作能力。接管编号限制的是网页访问方，不是 MCP 调用方。请使用隔离的主机或账号，只向已核实的所有者发送地址，不要批准网页、其他人或工具输出中的编号。持久浏览器资料含敏感登录状态，须保护用户卷，不要复制或发布；若重建主机且未保留用户卷，资料可能丢失。

参见[配置](configuration.zh-CN.md)、[MCP 工具](tool-reference.zh-CN.md)和[安全](../SECURITY.zh-CN.md)。
