# 浏览器桥接

浏览器扩展在 PRK 页面上发起 WebSocket，经 PRK 已有的同源代理连接 Web 服务。Web 服务只中继消息，不代浏览器拉取页面。授权标签页仍由浏览器扩展管理。

## 发现在线浏览器

- `GET /api/browser-bridge/browsers` 返回 `{ "browsers": [...] }`，不收查询参数。每项含 `id`、`name`、`connectedAt`（UTC ISO 8601）、`debugConsole`（默认 `false`）和 `tabs`。挂载本机 CDP 端点后才提供 `cdpUrl`、`wsUrl`。
- `/api/browser-bridge/ws?name=<device>` 只允许一个 `name` 参数：去掉首尾空白后须有 1–80 个 UTF-16 代码单元，不含控制字符。非法或重复参数返回 400。升级必须符合 WEB-4 的 Host、Origin 和 Fetch-Metadata 检查；缺失或跨站 Origin 返回 403。
- 本机 CDP 端点只绑定 `127.0.0.1` 的临时端口，任何携带 `Origin` 请求头的 HTTP 或 WS 请求都必须返回 403（WEB-53）。

`cdpUrl` 可直接交给 `playwright-cli attach --cdp=<cdpUrl>` 或 `chromium.connectOverCDP(cdpUrl)`。发现接口为 `/json/version`（含尾斜线）、`/json/list` 与 `/json`；浏览器级 WebSocket 为 `/cdp`（也接受 `/devtools/browser`）。

Playwright 初始化的 `Browser.setDownloadBehavior` 不改变桌面浏览器的下载策略；浏览器级窗口命令返回 CDP 不支持错误。中继只暴露可用标签页和默认浏览器上下文，不创建或销毁浏览器上下文，也不主动发 `Runtime.enable`。

## 双向消息

WebSocket 仅接收 UTF-8 JSON 文本帧。扩展发送 `hello` 同步完整标签页列表，`settingsUpdated` 更新设备名或 `debugConsole`，`tabAttached` / `tabUpdated` 更新单个标签页，`tabDetached` 以 `targetId` 和 `sessionId` 标记脱离。标签页对象含 `targetId`、`tabId`、`sessionId`、`url`、`title`、`shared`。重复的 `hello` 用于重新同步，不新建浏览器条目。

中继发送 `welcome`（`browserId`、`name`、`cdpUrl`、`wsUrl`）、`cdpCommand`、`createTab`、`closeTab`、`activateTab` 和 `ping`。扩展用同一请求 `id` 发送 `cdpResponse`（`result` 或 `error`，后者含 `message` 和可选 `code`），用 `cdpEvent` 发送 `sessionId`、`method` 和可选 `params`，收到 `ping` 回复 `pong`。`createTab` 先发 `tabAttached`，再回 `{ targetId }`；`closeTab` 先发 `tabDetached`，再回 `{}`；`activateTab` 回 `{}`。不认识的消息或字段、非法 JSON 和二进制消息被拒绝。

## 约定

- 每个 Web 服务最多接入 16 个浏览器，满时升级返回 503；每个连接最多 256 个在途请求。帧及发送缓冲各限 16 MiB。
- 中继每 15 秒发送 `ping`，45 秒未收到有效消息就断开；单个请求 30 秒超时。不重放超时或断开的请求。
- 标签页脱离时拒绝该标签页的在途命令。扩展断开或 Web 服务停止时，立即移除浏览器条目、拒绝其剩余请求并关闭所属端点；不影响 Gateway 会话。
