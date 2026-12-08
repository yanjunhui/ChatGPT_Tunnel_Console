<!-- Created by Yanjunhui -->
# 更新记录

[English](CHANGELOG.md) | 简体中文

## 未发布

- 新增按需浏览器桌面接管。临时 HTTPS 入口绑定发起浏览器，编号限一次使用；关闭入口后保留私有桌面与浏览器状态。

## 0.3.3 — 2026-11-01

- 支持混合视觉类 Xfce 桌面产生的恒等映射 DirectColor XWD，解码前验证完整色表。
- 通过 `openai/fileParams` 增加 ChatGPT 附件上传，兼容本地路径上传；验证 HTTPS 域名及公网 DNS 地址、隐藏签名链接、限制附件暂存为 512 MiB，并经 SFTP 原子重命名发布。
- 增加回归测试和中英文附件文档。

## 0.3.2 — 2026-11-01

- 延长原生非 ASCII 按键间隔，改善 Unicode 输入，增加多语种真实桌面回读验证；ASCII 间隔及 VNC 输入不变。
- 说明文本分段及应用响应限制；事件送达成功仍需核对实际结果。

## 0.3.1 — 2026-11-01

- 修复真实 ChatGPT 只能看到截图尺寸的问题：两种截图工具省略仅含元数据的结构化输出，保留 PNG 图片及文本 JSON 元数据；依赖结构化截图尺寸的客户端需改读 `content[1].text`。
- 保留 SFTP 下载类型化结果，以及原生／VNC 的独立行为。

## 0.3.0 — 2026-11-01

- 新增四项经 SSH/X11 的原生 `desktop-*` MCP 工具，独立于 VNC；工具发现共 21 项。
- 将自带 Xvfb 桌面与可选 x11vnc 服务分离，两组工具可单独启用，关闭 VNC 后仍能原生截图及输入。
- 新增独立桌面配置、初始化时可选 VNC 问题、有界 XWD 解码，以及非登录 SSH 环境的 UTF-8 输入处理。
- 新增真实容器独立性、中文输入和认证验证，并提供双语操作及升级文档。
- 明确命令工具描述，不改变目标权限；客户端审批规则仍然适用。

## 0.2.0 — 2026-11-01

- 项目／仓库更名为 ChatGPT_Tunnel_Console，Go 模块改为 `github.com/yanjunhui/ChatGPT_Tunnel_Console`，主命令改为 `tunnel-console-mcp`。
- 新增按配置启用的 VNC 截图、鼠标手势、组合键和 Unicode 输入四项 MCP 工具，经 SSH 转发访问；现有 SSH/SFTP 契约继续可用。
- 无新增 Go 依赖，实现有界 RFB 3.3/3.7/3.8 Raw 截图、桌面尺寸变化、None/VncAuth 鉴权及取消清理。
- 增加可选 TigerVNC/Openbox Docker 桌面、初始化桌面选项、真实桌面验收及完整双语配置／工具文档。
- 保留原部署路径、Compose／卷标识、环境配置和旧命令别名；已有配置关闭 VNC，本次源码发布不升级正在运行的 0.1.1 服务。

## 0.1.2 — 2026-11-01

- 修复 run、serve、check、doctor、install-tunnel 的 `--help` 错误退出；增加覆盖这些命令及 init 的回归测试。
- 根据漏洞审查，将最低 Go 工具链及 Docker 构建基线提升至 1.26.10。
- 将 Go 模块路径统一为 `github.com/yanjunhui/ChatGPT_Tunnel_SSH`。
- 支持通过 Compose 镜像标签区分验收构建和正式部署。
- Docker 构建前先创建项目临时目录，支持首次检出的干净环境。
- 使 Docker 测试夹具兼容不同 Linux 宿主机用户编号，说明挂载目录归属要求，并保留私有配置权限。
- 完善公开源码发布：MIT 许可、中英贡献／安全／第三方文档、CI、依赖更新、文档检查和敏感信息扫描；公开部署记录已去除私人标识。

MCP 工具契约与 0.1.1 兼容。本次源码发布不会自动升级已有部署；记录中的正式部署仍为 0.1.1。

## 0.1.1 — 2026-11-01

- 为内联 SFTP 下载增加 `outputSchema` 和类型化 `structuredContent`，保留原有文本 JSON 响应，明确返回空文件字段。
- 通过真实隧道、SSH 和 SFTP 调用验收正式容器升级，详见[验证记录](docs/archive/verification.zh-CN.md)。
- 完成英文主文档及完整简体中文配套，并补充双语源码注释。

## 0.1.0 — 2026-11-01

- 实现独立 Go MCP 服务，提供 13 项 SSH、PTY／会话及 SFTP 工具。
- 接入官方 OpenAI 出站隧道，提供原生系统服务安装和 Docker 一次性初始化。
- 增加本地协议测试及隔离 Docker OpenSSH 验收测试。
