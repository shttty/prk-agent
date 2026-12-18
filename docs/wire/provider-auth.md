# Provider 账号登录与凭据状态

规则：[GEN-1](../contract.md)、[GEN-2](../contract.md)、[GEN-7](../contract.md)、[WEB-4](../contract.md)、[WEB-59](../contract.md)。

## Wire 方法与 HTTP 路由

所有接口均由 Gateway 独占共享 `ModelRuntime` 执行；凭据仅保存在 Pi 原生 `auth.json`（或 provider 自身存储），Gateway 与 Web 层不另建凭据存储，也不向客户端回传任何 access token、refresh token、API key 或 secret 原值。

| HTTP Route | Body / Query | Wire Method | Result |
| --- | --- | --- | --- |
| `GET /api/settings/provider-auth` | none; no query | `providerAuthList` `{}` | `ProviderAuthList` |
| `POST /api/settings/provider-sources` | `{providerId,create,name,api?,baseUrl?,proxy?}` | `providerSourceSave` | `{refreshed:boolean}` |
| `POST /api/settings/provider-auth/login` | `{providerId,type}` | `providerAuthLoginStart` | `ProviderLoginSnapshot` |
| `GET /api/settings/provider-auth/login/:loginId` | none; no query | `providerAuthLoginGet` `{loginId}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/login/:loginId/respond` | `{promptId,value}` | `providerAuthLoginRespond` `{loginId,promptId,value}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/login/:loginId/cancel` | `{}` | `providerAuthLoginCancel` `{loginId}` | `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/logout` | `{providerId}` | `providerAuthLogout` `{providerId}` | `ProviderLogoutResult` |

## 自定义模型源（[WEB-66](../contract.md)）

- `ProviderAuthList.sourceApis` 列出自定义源支持的协议。`providers[].custom` 仅标记 models.json 中不归内置、radius 或插件所有的源，含 `api?`、不含 URL 认证信息/查询/片段的 `baseUrl?`、`proxy: default|direct|custom`、`keyProtected`。不回传代理地址。首页列出已配置凭据、已保存凭据或自定义源；添加页按 `methods` 独立提供 OAuth / API Key。
- `create:true` 必须给出协议、HTTP(S) baseUrl 和未被配置、注册、插件或凭据占用的 ID；写入空 models。编辑按原 ID 定位，省略的字段保留。`proxy` 省略保留，null 跟随默认，false 直连，字符串为 HTTP(S) 代理。变更代理及所有权须重启 Gateway 后生效。
- 按当前文件增量写入后，仅本地刷新该源并发布目录事件。`refreshed:false` 表示配置已写入但未确认可用，此时不继续登录。API Key 经独立登录和应答写入 Pi 存储；后续失败不回滚配置，用户可重开该源继续。自定义源有 models.json apiKey 或受保护的存储凭据时不覆盖、不登出。自定义源的字面密钥按 Pi 配置表达式转义一次。

## 脱敏状态与交互快照

- `ProviderAuthEntry` 除上述 `custom` 外仅暴露 `id`、`name`、`configured`、`activeType`（`"oauth" | "api_key"`）、`source`、`sourceLabel`、`storedType`、`canLogout`、`methods`（`oauth` / `apiKey` 标签信息）及 `activeLoginId`。
- `ProviderLoginSnapshot` 仅暴露 `loginId`、`providerId`、`providerName`、`type`、`status`（`"running" | "waiting_input" | "succeeded" | "failed" | "cancelled"`）、有界 `events`（`progress` / `info` / `auth_url` / `device_code`）、当前待答 `prompt`（`text` / `secret` / `manual_code` / `select`）及错误或目录刷新警告。
- `providerAuthLoginRespond` 的 `value` 仅在内存中交给当前待答 `interaction.prompt` 回调，不记入 `events`、快照、日志或任何会话记录。

## 生命周期与模型刷新

- 同一 `providerId` 同时只允许一个活跃登录流程；重复启动或登录进行中发起登出返回 `CONFLICT`（HTTP 409）。
- 登录流程支持 `AbortSignal` 取消与超时（10 分钟）清理；若 provider 通过 `prompt.signal` 取消待答输入（如本机回环回调先完成），待答 `prompt` 自动清除。
- 登录成功后 Gateway 尝试刷新该 provider 的在线模型目录（失败记入 `catalogWarning`，不否定已保存凭据），并发布 `model_catalog_changed` 集合事件；登出成功后同样发布 `model_catalog_changed`，无需重启 Gateway。
- Gateway 启动完成能力发现后，像 Pi 交互模式启动一样在后台刷新全部 provider 目录（`PI_OFFLINE` 时只读本地，限时 15 秒），启动期间先用已落盘目录；模型菜单的「刷新模型列表」经 `modelCatalogRefresh` 手动再跑一轮。同一时刻只跑一轮，后来的调用复用在途刷新（Pi 每开一轮会取消同一 provider 上一轮的联网阶段）。单个 provider 失败只记带时间戳的日志、保留其已存目录，手动刷新另在 `refreshWarnings` 返回；刷新后目录有变化即发布 `model_catalog_changed`。
- Gateway 关闭时取消所有活跃登录流程，并等待 `modelRuntime.settleCredentialWrites()`。

## Provider models

`POST /api/settings/provider-models/` 下列操作不接受查询参数，仅面向已保存的自定义源：

- `list` → `providerModelsList({providerId})` 返回 `{api,levels,configured,templates,discoverable}`。configured 每项含 hasOverride，标明本源是否有同 ID 覆盖。本地读取 Pi 内置和已配置聊天模型，模板来源 provider、API、ID 仅供识别；跨协议精确 ID 唯一命中内置时自动填入，否则用户选模板或手填。
- `discover` → `providerModelsDiscover({providerId})` 仅显式对该源的 OpenAI Completions / Responses 基址 GET `models`，使用源认证和代理，不跟随重定向。返回 `{ids}` 或 `{code:"unavailable"}`，失败仍可手动添加。
- `apply` → `providerModelsApply({providerId,changes})` 返回 `{refreshed}`。每项 `{id,api,fields,before?}`：新模型省略 before，已配置模型显式编辑携带原参数；移除单独提交一项 `{id,api,before,remove:true,hasOverride}`，同时删除本源同 ID 覆盖，覆盖存在性变化或参数冲突整批拒绝。仅增量写目标，不改协议、认证、代理、其它模型或模板关联。沿用源保存的刷新及事件规则。
- `fields` 为 `contextWindow,maxTokens,input,reasoning,thinkingLevelMap,cost?`。移除的档位传 `null`，省略沿用 SDK 默认。四项费率 `input,output,cacheRead,cacheWrite` 按 USD/百万 token，`tiers` 按输入超过 `inputTokensAbove` 生效。模型目录、模板与发现结果均不含凭据和请求头。

## 约定

- 登录流程状态只保存在 Gateway 内存，终态快照短时保留后自动清理，不落盘、不跨重启续传。
- 运行于 Linux 桌面 `systemd --user` 的 Gateway 若继承了 `DISPLAY` / `WAYLAND_DISPLAY`，某些外部 OAuth 插件可能默认尝试在本机打开浏览器而非走手动回调粘贴；远程/手机浏览器使用时可在 Gateway 环境中按插件文档启用手动 OAuth 模式（或取消桌面显示变量）。
