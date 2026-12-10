# Provider 账号登录与凭据状态

规则：[GEN-1](../contract.md)、[GEN-2](../contract.md)、[GEN-7](../contract.md)、[WEB-4](../contract.md)、[WEB-59](../contract.md)。

## Wire 方法与 HTTP 路由

所有接口均由 Gateway 独占共享 `ModelRuntime` 执行；凭据仅保存在 Pi 原生 `auth.json`（或 provider 自身存储），Gateway 与 Web 层不另建凭据存储，也不向客户端回传任何 access token、refresh token、API key 或 secret 原值。

| HTTP Route | Body / Query | Wire Method | Result |
| --- | --- | --- | --- |
| `GET /api/settings/provider-auth` | none; no query | `providerAuthList` `{}` | `ProviderAuthList` |
| `POST /api/settings/provider-auth/login` | `{providerId,type}` | `providerAuthLoginStart` | `ProviderLoginSnapshot` |
| `GET /api/settings/provider-auth/login/:loginId` | none; no query | `providerAuthLoginGet` `{loginId}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/login/:loginId/respond` | `{promptId,value}` | `providerAuthLoginRespond` `{loginId,promptId,value}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/login/:loginId/cancel` | `{}` | `providerAuthLoginCancel` `{loginId}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/logout` | `{providerId}` | `providerAuthLogout` `{providerId}` | `ProviderLogoutResult` |

## 脱敏状态与交互快照

- `ProviderAuthEntry` 仅暴露 `id`、`name`、`configured`、`activeType`（`"oauth" | "api_key"`）、`source`、`sourceLabel`、`storedType`、`canLogout`、`methods`（`oauth` / `apiKey` 标签信息）及 `activeLoginId`。
- `ProviderLoginSnapshot` 仅暴露 `loginId`、`providerId`、`providerName`、`type`、`status`（`"running" | "waiting_input" | "succeeded" | "failed" | "cancelled"`）、有界 `events`（`progress` / `info` / `auth_url` / `device_code`）、当前待答 `prompt`（`text` / `secret` / `manual_code` / `select`）及错误或目录刷新警告。
- `providerAuthLoginRespond` 的 `value` 仅在内存中直接交给当前待答 `interaction.prompt` 回调，不记入 `events`、快照、日志或任何会话记录。

## 生命周期与模型刷新

- 同一 `providerId` 同时只允许一个活跃登录流程；重复启动或登录进行中发起登出返回 `CONFLICT`（HTTP 409）。
- 登录流程支持 `AbortSignal` 取消与超时（10 分钟）清理；若 provider 通过 `prompt.signal` 取消待答输入（如本机回环回调先完成），待答 `prompt` 自动清除。
- 登录成功后 Gateway 尝试刷新该 provider 的在线模型目录（失败记入 `catalogWarning`，不否定已保存凭据），并发布 `model_catalog_changed` 集合事件；登出成功后同样发布 `model_catalog_changed`，无需重启 Gateway。
- Gateway 启动完成能力发现后，像 Pi 交互模式启动一样在后台刷新全部 provider 目录（`PI_OFFLINE` 时只读本地，限时 15 秒），启动期间先用已落盘目录；模型菜单的「刷新模型列表」经 `modelCatalogRefresh` 手动再跑一轮。同一时刻只跑一轮，后来的调用复用在途刷新（Pi 每开一轮会取消同一 provider 上一轮的联网阶段）。单个 provider 失败只记带时间戳的日志、保留其已存目录，手动刷新另在 `refreshWarnings` 返回；刷新后目录有变化即发布 `model_catalog_changed`。
- Gateway 关闭时取消所有活跃登录流程，并等待 `modelRuntime.settleCredentialWrites()`。

## 约定

- 登录流程状态只保存在 Gateway 内存，终态快照短时保留后自动清理，不落盘、不跨重启续传。
- 运行于 Linux 桌面 `systemd --user` 的 Gateway 若继承了 `DISPLAY` / `WAYLAND_DISPLAY`，某些外部 OAuth 插件可能默认尝试在本机打开浏览器而非走手动回调粘贴；远程/手机浏览器使用时可在 Gateway 环境中按插件文档启用手动 OAuth 模式（或取消桌面显示变量）。
