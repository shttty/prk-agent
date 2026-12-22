# Independent Web workbench HTTP/SSE

规则：[GEN-1](../contract.md)、[WEB-4](../contract.md)、[GEN-7](../contract.md)、[模块约定](native.md#约定)、[LIFE-1](../contract.md)。
`node src/main.ts gateway` 在 Gateway 进程内（作为同进程的 socket 客户端）于同一监听地址提供 `/api`（JSON / SSE / 工作区二进制传输 / 终端与 browser-bridge WebSocket）和构建后的 `web/dist` 静态 UI（可用 `http.ui = false` 或 `--no-ui` 关闭静态 UI 与登录页，非 `/api/*` 返回 404；`--no-http` 不开 HTTP，只留 Unix socket）。
`web/` 仍为独立 npm package，`vite` 仅用于前端开发热更新（`npm --prefix web run dev`）和浏览器测试；`API_ROOT` 为 same-origin `/api`。
默认从 `http.port`（8787）起监听，遇 `EADDRINUSE` 自动 `+1` 顺延最多 50 次（`--port 0` 取临时端口，`http.strictPort = true` 或 `--strict-port` 关闭顺延）。

## Independent Web workbench

| Route | Body / query | Gateway method / result |
| --- | --- | --- |
| `POST /api/auth/login` | `{token:string}`；no query | 校验 token（`timingSafeEqual`），通过则种 `HttpOnly; SameSite=Lax; Path=/`（HTTPS 或 `X-Forwarded-Proto: https` 加 `Secure`；非 `rotateOnStart` 设 30 天 Max-Age）HMAC Cookie，返回 `{authenticated:true,authEnabled}`；错误返回 401 |
| `POST /api/auth/logout` | `{}`；no query | 清除 `prk_auth` Cookie，返回 `{authenticated:false}` |
| `GET /api/workbench` | none | `workbench` |
| `GET /api/models` | none | `modelCatalog` |
| `POST /api/models/refresh` | exactly `{}`; no query | `modelCatalogRefresh` → `ModelCatalog` 加可选 `refreshWarnings:string[]`（保留旧目录的 provider 与原因，不含凭据）；目录有变化另推 `model_catalog_changed` |
| `GET /api/entries` | none; no query | `entry_list` → `{entries}` |
| `POST /api/entries/:entryId/bind` | exactly `{sessionId:string|null}`; no query | `entry_bind` → `EntryRecord` |
| `POST /api/entries/:entryId/rename` | exactly `{label}`; no query | `entry_rename` → `EntryRecord` |
| `GET /api/ui` | none | `{extensionUiRenderIntervalMs,sessionDisplayCacheSize,gatewayRestartUnit,authEnabled}`（Web-local config） |
| `POST /api/ui/replays` | [录制批次](#ui-replays) | `{chainId,seq}` |
| `GET /api/ui/replays` | `from?`、`to?`、`pageId?`、`marked=1?` | `{chains}` |
| `GET /api/ui/replays/:chainId` | `seq` | `{chainId,seq,payload}` |
| `GET /api/settings/main` | none | `mainSpaceGet` → `MainSpaceSettings` |
| `POST /api/settings/main` | `MainSpaceConfig`（`delegation?`,`model?`,`thinkingLevel?`,`defaultCwd?`,`capabilities?`,`defaultSubscribe?`,`instructions?`）；no query | `mainSpaceSet` → `MainSpaceSettings` |
| `GET /api/settings/model-defaults` | none; no query | `modelDefaultsGet` → `ModelDefaultsSettings` |
| `POST /api/settings/model-defaults` | `ModelDefaultsChange`; no query | `modelDefaultsSet` → [最新两组设置](sessions.md#model-defaults) |
| `POST /api/settings/provider-models/{list,discover,apply}` | no query; [参数及返回值](provider-auth.md#provider-models) | `providerModelsList` / `providerModelsDiscover` / `providerModelsApply` |
| `GET /api/settings/kernel-execution` | none | `kernelExecutionGet` → `KernelExecutionSettings` |
| `POST /api/settings/kernel-execution` | exactly `KernelExecutionSettings`; no query | `kernelExecutionSet` → `KernelExecutionSettings` |
| `GET /api/settings/tool-title` | none | `toolTitleGet` → `{enabled:boolean}` |
| `POST /api/settings/tool-title` | exactly `{enabled:boolean}`; no query | `toolTitleSet` → `{enabled:boolean}` |
| `GET /api/settings/soul` | none | `soulGet` → `SoulView` |
| `POST /api/settings/soul` | exactly `{content:string,revision:string}`; no query | `soulSave` → `SoulView`; `CONFLICT` (409) when the file changed since `revision`, `INVALID_REQUEST` when unconfigured or over `limits.contextFileBytes` |
| `GET /api/settings/metrics` | none | `metricsGet` → `MetricsView` |
| `POST /api/settings/metrics` | `{enabled:boolean,port:integer 1024..65535,host?:IP literal}`; no query | `metricsSet` → `MetricsView`; `CONFLICT` (409) when the host or port cannot be bound |
| `GET /api/settings/provider-auth` | none; no query | `providerAuthList` → `ProviderAuthList`（只返回脱敏状态，不回传凭据） |
| `POST /api/settings/provider-sources` | `ProviderSourceInput`; no query | `providerSourceSave` → `ProviderSourceResult`（不含密钥；见 [模型源](provider-auth.md)） |
| `POST /api/settings/provider-auth/login` | exactly `{providerId,type:"oauth"|"api_key"}`; no query | `providerAuthLoginStart` → `ProviderLoginSnapshot`；同 provider 并发登录报 `CONFLICT` (409) |
| `GET /api/settings/provider-auth/login/:loginId` | none; no query | `providerAuthLoginGet` → `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/login/:loginId/respond` | exactly `{promptId,value}`; no query | `providerAuthLoginRespond` → `ProviderLoginSnapshot`；输入仅透传给 SDK `interaction.prompt` |
| `POST /api/settings/provider-auth/login/:loginId/cancel` | exactly `{}`; no query | `providerAuthLoginCancel` → `ProviderLoginSnapshot` |
| `POST /api/settings/provider-auth/logout` | exactly `{providerId}`; no query | `providerAuthLogout` → `ProviderLogoutResult` |
| `POST /api/gateway/restart` | `{}` | 不转发 Gateway；HTTP 层执行 `systemctl --user restart -- <gateway.systemdUnit>`，见下 |
| `GET /api/sessions/events` | none | `subscribeSessions`；SSE 工作台集合事件 |
| `POST /api/sessions` | `{target,cwd?,label?,project?:{id,name}|{name}}`，或 `{main:true,target?,cwd?,label?}` | `createSession` |
| `GET /api/sessions/:sessionId` | none | `state` |
| `GET /api/sessions/:sessionId/history` | none; no query | `history` |
| `GET /api/sessions/:sessionId/history-page` | `?before=ENTRY_ID` / `?through=ENTRY_ID` (`?through=` for empty) / `?throughEntryId=ENTRY_ID` (`before` 与 `through` 互斥，`throughEntryId` 可单传或与之一同传入) | `historyPage`；只读，含归档 |
| `GET /api/sessions/:sessionId/turn-outline` | none; no query | `turnOutline`；只读，含归档，返回当前分支轻量轮次大纲 `{historyThrough,turns}` |
| `GET /api/sessions/:sessionId/native` | none; no query | `nativeCapabilities` |
| `POST /api/sessions/:sessionId/native` | `{requestId,action,args?}` | `nativeAction` |
| `GET /api/sessions/:sessionId/tool-content` | `?toolCallId=ID` | `toolContent` |
| `GET /api/sessions/:sessionId/prompt` | none; no query | [`sessionPrompt`](sessions.md#prompt)；运行时内存里最近一次模型请求及与前一次的差异，只读、不唤醒 |
| `GET /api/sessions/:sessionId/prompt/tools` · `/prompt/raw` | none; no query | [`sessionPromptPart`](sessions.md#prompt) `part:"tools"` / `"raw"`；最近一次请求的完整工具声明／完整请求体，只读、不唤醒 |
| `GET /api/sessions/:sessionId/prompt/messages` | optional `?offset=N&limit=N` | `sessionPromptPart` `part:"messages"`；最近一次请求的一页完整消息 |
| `POST /api/sessions/:sessionId/recover` | `{mode:"auto"}` / `{mode:"new",target,cwd?}` | `recoverSession` |
| `POST /api/sessions/:sessionId/rename` | `{label}` | `renameSession` |
| `POST /api/sessions/:sessionId/archive` | `{confirm:true}` | `archiveSession` |
| `GET /api/sessions/:sessionId/archive-preview` | none | `archivePreview` |
| `POST /api/projects` | `{name,defaultTarget?,defaultCwd?}` | `createProject`；返回 `ProjectSnapshot`，并推 `project_changed` |
| `POST /api/projects/:projectId/defaults` | `{defaultTarget?,defaultCwd?}` | `updateProjectDefaults`；修改或清空默认实例与目录，只影响后续新建会话 |
| `POST /api/projects/:projectId/archive` | `{confirm:true}` | `archiveProject`；部分失败仍为 200，结果含 `error` 与已／未归档清单；全成功标记项目已归档并推 `project_removed` |
| `GET /api/projects/:projectId/archive-preview` | none | `archiveProjectPreview` |
| `POST /api/projects/:projectId/rename` | `{name}` | `renameProject` |
| `POST /api/archive/:group/unarchive` | `{}` | `unarchive` |
| `POST /api/archive/:group/purge` | `{confirm:true}` | `purgeArchive` |
| `GET /api/sessions/:sessionId/events` | none | `subscribe`；SSE `snapshot` / `host` |
| `POST /api/sessions/:sessionId/send` | `{requestId,message,queue?,mode?,references?}` | `send` |
| `POST /api/sessions/:sessionId/send-status` | `{requestId,streamId}` | [`sendStatus`](sessions.md#send-status)；对未见过的 `requestId` 有撤销副作用，所以用 POST；Web→Gateway 用 `http.requestTimeoutMs` 等待在途 send |
| `PATCH /api/sessions/:sessionId/project` | `{project:{id,name}|null}` | `assignProject` |
| `POST /api/sessions/:sessionId/cancel` | `{operationId,cell?:{kernelId,cellId}}` | `cancel`；省略 `cell` 只停当前匹配轮次，不代选后台项 |
| `POST /api/sessions/:sessionId/kernel/interrupt` | `{kernelId,cellId,cellOnly?}` | [`kernelInterrupt`](sessions.md#methods)；浮条与 ask 用 `cellOnly:true`，省略可附带停止原生轮并返回排队输入；不唤醒休眠会话 |
| `GET /api/sessions/:sessionId/kernel/result` | query `cellId`, optional `imageIndex` | `kernelResult`；只读、不唤醒 |
| `POST /api/sessions/:sessionId/manage` | `{action:"transfer",owner}` / `{action:"upgrade"}` | `manageSession` |

Browser selection fragment：`/#sessionId=SESSION_ID`。
路由中的 `sessionId` 是 Pi 原生会话身份，不提供额外视图 selector。
未声明或重复 query 参数与未知 body 字段返回 400。

`kernel-execution` 由 Gateway 读写；POST 使用同源校验，原子保存 `kernel.asyncExecution` 与 `kernel.defaultCellMode`，不重载或唤醒会话。请求和结果见 [`KernelExecutionSettings`](sessions.md#methods)（[WEB-32](../contract.md)）。

`tool-title` 由 Gateway 读写；POST 使用同源校验并原子保存 `session.toolTitle`，下次模型请求生效，不重载或唤醒会话。

`metrics` 由 Gateway 读写；POST 使用同源校验，先关旧监听，再绑定新 `host`/`port`，最后原子保存 `metrics.enabled`/`metrics.host`/`metrics.port`，立即生效，不需重启 Gateway。地址或端口无法监听时返回 409 `CONFLICT`，按旧 host:port 重新监听，配置文件和 `metricsGet` 的回答保持原状；非法请求 400 且不写盘。见 [Gateway metrics](../metrics.md#switch-and-port)。

两个 SSE（`/api/sessions/events`、`/api/sessions/:sessionId/events`）的首帧是 `snapshot`，客户端以它为唯一底稿，不先 GET `workbench` 或会话快照。单会话首帧是主动 `subscribe` 响应的转发；后续的轻量 `snapshot` 作为普通 SSE `host` 事件转发，历史由浏览器按锚点主动读取（[WEB-49](../contract.md)）。Gateway 在首帧前拒绝订阅时，响应仍为 200 `text/event-stream`，只发一个 `event: error`，data 为 JSON 错误形状 `{error,code?,details?}`（与 JSON 路由相同，`code` 如 `NOT_FOUND`、`BUSY`），随即结束流（[WEB-50](../contract.md)）；客户端收到后关闭 EventSource，不自动重连。

订阅成功后，两个 SSE 都按 `http.heartbeatMs`（默认 15 秒）发送 `event: keepalive`，数据为 `{}`。浏览器只把心跳当作连接活动，不拿它更新快照或序号。页面可见时，每条流在连接打开及收到任意事件时各自重计 35 秒；无活动则关闭并静默重订阅该流。页面隐藏时暂停计时；回到前台立即静默重开两条流（即使旧流仍报 `OPEN`），成功后重新计时。流报错（含代理回非 SSE 响应，如 502）时页面自行关闭该流，两条流共用一个指数退避调度重开：1 秒起每次翻倍、封顶 30 秒、乘 0.5–1 随机抖动，任一流成功且两条都就绪后计数清零；按钮、`online`、回前台和发送都立即重开，跳过剩余等待。回到前台和流报错共用 3 秒重连宽限：宽限内恢复不显示任何断线提示，超过宽限仍未恢复才显示带倒计时的连接提示和侧栏断线状态；Gateway 拒绝订阅时立即提示，不重试。工作台流确认失联时原有下发等待仍按断线结算。

浏览器发 `/send` 时，已活动会话等 15 秒确认，需要唤醒或启动则等 30 秒。超时不重发，按 `sendStatus` 或重连快照结算。接到操作 ID 后，如果本次发送开始到确认后 2.5 秒都没有收到有效会话快照或推进序号的事件，浏览器重开该会话订阅。心跳只证明流有活动，不代替发送进展。

工作台 SSE 的 `collection` 事件以 `sessionId` 和类型更新非选中会话的行状态：`session_starting` → `starting`、`session_running` → `running`、`session_background` → `background`、`session_idle` → `idle`、`session_awake` → `details.state`、`session_sleeping` → `sleeping`、`session_closed` → `closed`。唤醒失败而保留休眠身份时也发布 `session_sleeping`。这些事件不携带完整会话行或消息，客户端不另开该会话的 SSE，也不重取工作台（[WEB-51](../contract.md)）。

所选及非选中行均通过 `session_attention_changed` 更新关注状态：`details:{blocked:boolean,asking:boolean,stopped:boolean,retryPending:boolean,background:boolean}`。首帧会话快照和工作台行省略为假的标记。`blocked` 表示[等待用户操作](extension-ui.md#waiting-for-user-input)，不改变执行 `state`；`background` 只表示有托管后台工作，侧栏状态仍以 `state` 为准。模型轮次失败时，`retryPending` 表示可重试的错误正在等待重试宽限；宽限结束仍未恢复即换成 `stopped`。不可重试错误直接 `stopped`，取消及已知继续不进入 `stopped`；下次接受用户输入或 SDK 开始运行清除。宽限只改变展示，不延迟完成应答或拦截新输入。

`session_idle.details.completed:true` 只在会话真正空闲且对应运行正常完成时发布；`running → background` 不点亮「有新结果」。浏览器为非当前会话显示「有新结果」，选中后清除；未读只在本页面保存，不随页面刷新恢复。侧栏按等待操作、出错停止、运行（含宽限）、后台运行、有新结果、空闲或休眠排序显示关注状态；折叠父行和分组保留最高的提示。

列表行为 closed 的会话只读一次 `GET /api/sessions/:sessionId/history`：其 `session` 是该会话当前的行，仍 closed 则显示只读历史、不订阅；已被其他观察端恢复则用这一行更新列表并改为订阅，不再先 GET 整份 `workbench` 确认状态。

`POST /api/sessions` 的 `CreatedSession` 就是新会话的列表行与底稿：网页用它选中新会话后只开该会话的 SSE 和读取 native 目录，不再 GET 快照或 `workbench`；创建失败时也不重取列表，Gateway 若实际建成会话，其 `session_derivation_changed` 行事件会带来该行。

入口使用工作台首帧的 `entries` 和 `collection` SSE 中的 `entry_changed`（`details` 为一条完整 `EntryRecord`）；条目身份来自 URL 路径。写入沿用 Host/Origin/Fetch-Metadata 校验，字段与行为见 [entries](entries.md)。

## Themes

POST `/api/themes/list` (`{}`) and `/api/themes/delete` (`{id,confirm:true}`) return `{themes}`. POST `/api/themes/preview` and `/api/themes/import` take `{theme}` and return `{theme,warnings}`. Each contrast warning carries `{id,ratio,surface?}`; `body-<surface>` and `secondary-<surface>` include the surface token. The Web labels the pair by id.

`INVALID_REQUEST` carries `details.reason`: `theme-not-object`, `theme-unknown-field` (`field`), `theme-name-required`, `theme-mode-invalid`, `theme-tokens-invalid`, `theme-unknown-token` or `theme-color-invalid` (`key`), `theme-builtin`, `theme-id-invalid`.

## UI replays

`WEB-69`：录制偏好按浏览器配置文件和来源（协议、主机、端口）隔离，首次关闭，与旧遥测设置无关。手动开启后，同源页面刷新、重新打开或新建时自动开始各自的录制。离页只停止本页采集，恢复时读取最新偏好。手动关闭后同源页面都停止，不撤回已送达的批次。存储失败和本页录制失败需明确提示。

读取和写入沿用现有 HTTP 访问策略；关闭应用登录时，能访问该实例的其他人也能检索和读取。录制包含页面正文、输入和交互，密码及指定凭据控件除外。回放使用禁网、禁脚本的隔离文档。

- POST `{pageId,chainId,seq,start,end,version,marks,payload}`。页面与快照链分别用 UUID v4；`seq` 自 0 连续。`start/end` 及标记数组 `marks` 为 Unix 毫秒，`version` 为前端版本。`payload` 为 rrweb 事件数组（UTF-8 JSON → gzip → Base64），链开头为 Meta 和完整快照，增量、性能和 PRK 自定义事件沿同一时间线。每个新快照独立开链。单批编码后超过 1 MiB 时，Web 按序拆成多批；单个事件仍超限时，把它的 JSON 文本切成有序的 `prk-part` 自定义事件（payload `{id,index,count,text}`，时间戳沿用原事件），每片独立一批，由 Web 播放器按序重组；服务端不感知分片。
- 整包上限取 1 MiB 和 HTTP 请求上限较小值；消息格式错误 400、断序 409、超限 413。HTTP 端校验包络，不解压回放内容，SQLite 事务提交后才确认。只有对应标记批次回执才表示标记已保存。
- 列表以 `end` 倒序返回最多 100 链，按时间段相交、页面及有标记过滤。条目 `{pageId,chainId,start,end,version,marks,bytes,lastSeq}`。按 `0..lastSeq` 分批读取；缺批或已淘汰返回 404，不能跨链补接。
- `${home}/ui-replays.sqlite` 按最后接收时间保留 24 小时，压缩载荷总量最多 256 MiB，先淘汰最旧整链。过期立即不可读，写入和每分钟清理；文件和 WAL 的实际占用另计。
## Gateway restart

规则：[WEB-21](../contract.md)、[WEB-49](../contract.md)。

`POST /api/gateway/restart` 要求 `{}`，沿用其他变更接口的 Origin / `Sec-Fetch-Site` 校验，无额外鉴权。HTTP 层自己 `execFile("systemctl", ["--user","restart","--",unit])`（不经 shell），超时为 `gateway.restartTimeoutMs`。`restart` 在 systemd 作业结束后返回，不等待 Gateway 重新接受连接。

| 结果 | Status | Body |
| --- | --- | --- |
| systemctl 退出码 0 | 200 | `{unit,restarted:true,output}` |
| `gateway.systemdUnit` 为空 | 409 | `{error,code:"NOT_CONFIGURED"}` |
| systemctl 非零退出 | 502 | `{error,code:"SYSTEMCTL_FAILED",details:{unit,exitCode,output}}`；`exitCode` 为 `null` 表示未能运行（如缺少 systemctl） |
| 超过 `gateway.restartTimeoutMs` | 504 | `{error,code:"SYSTEMCTL_TIMEOUT",details:{unit,output}}`；结果未知，客户端不得重放 |

`output` 为 systemctl 的 stdout+stderr，截断至 4000 字符。超时只终止 systemctl 客户端进程，systemd 的作业可能仍在继续。

重启使 Gateway 进程换代：所有会话进行中的回复中断、结果未知且不重放。`restart` 先发 SIGTERM，Gateway 正常关闭时按 [LIFE-3](../contract.md) 关闭 kernel 与模型终端、保留人工终端；卡死而被 systemd 强杀时按 [LIFE-5](../contract.md) 遗留 kernel。文件不受影响。浏览器沿用既有断线重连和新 `streamId` 规则（[ORD-3](../contract.md)、[ORD-10](../contract.md)），没有重启专用的重连通道。HTTP 层就在要重启的 Gateway 进程里，`systemctl` 作业会连同发起请求的进程一起结束，这次应答通常收不到，客户端按断线、结果未知处理（[WEB-21](../contract.md)）。

## Topical endpoints

- [Targets / discovery / browse](targets.md#http-routes)
- [Native capability / settings routes](native.md#capability-catalog)
- [Hosted extension UI](extension-ui.md)
- [Workspace file / terminal routes](workspace.md#private-workspace-http-routes)
- [Kernel / monitor routes](kernel.md#http-routes-and-events)
- [Tool library](tools.md#methods-and-http)
- [Skill library](skills.md#methods-and-http)
- [Gateway memory](memory.md#operator-routes)
- [Plugin config](plugin-config.md#operator-routes)
- [Artifacts](artifacts.md)
- [Provider auth](provider-auth.md)

## Browser request boundary

Specific bind 的 Host 为 exact listener authority；`0.0.0.0` / `::` 接受 syntactically valid Host，并按 `https`（直连 TLS 或 `X-Forwarded-Proto: https`）或 `http` 构造本次 expected origin。
默认开启 Web Token 认证（`[http.auth]`）：
- 凭据来源四态：默认生成 256-bit 随机 hex 持久化到 `<PRK home>/web-token`（`0600`）；`rotateOnStart = true` 每次启动仅在内存生成新 token（会话 Cookie）；`token = "..."` 使用固定 token；`enabled = false` 或 `--no-auth` 免登。禁止通过 CLI 传明文 token，配置接口不回传 token。
- Cookie `prk_auth` 存 `HMAC-SHA256(token, "prk-web-auth-v1")`，换 token 后旧 Cookie 立即失效。
- 页面 GET 带 `?token=<val>` 经 `timingSafeEqual` 校验通过后种 Cookie 并 `302` 重定向至剥掉 `token` query 的原路径；无效 `?token=` 返回 401 登录页。
- 未认证访问：开 UI 时普通页面导航返回`web/dist/login.html`（缺失返回 503），页面按 URL 中残留的 `token` 参数显示无效提示；`/assets/*` 构建资源公开，其他子资源返回 401；`/api/*`（含普通 API、SSE、终端 WS、browser-bridge WS、extension.zip、附件预览）未带有效 Cookie 且未带有效 `Authorization: Bearer <token>` 一律返回 401（WS 在 upgrade 前拒绝）。
JSON error shape / status mapping 见 [workspace](workspace.md#private-workspace-http-routes)。
界面 presentation、可信网络及认证边界见 [design notes](../design-notes.md#可信单用户与传输边界)。

## 约定

- Web 监听 host 不做 IP 范围或 DNS 名称限制，由 Node 解析并绑定；port 必须是 0–65535 的整数，0 表示临时端口，非 0 且非 strictPort 遇 `EADDRINUSE` 自动 `+1` 顺延至多 50 次。
- `src/http/application/start-application.ts` 先建立 Gateway 控制连接再启动 `listener/start-listener.ts`；应用关闭依次释放 HTTP listener 和 Web 拥有的 Gateway 客户端。
- `gateway-connection/client-state.ts` 持有原控制连接和共享流额度；路由直接调用 Gateway，同一 ctx 不另建会话、连接池或 SDK 状态。
- HTTP 路由表位于 `listener/requests/handle-request.ts`，静态 UI 与登录页归 `static-ui/` 与 `auth/`，业务入口位于各 `*-routes` 的公开层；请求体、响应编码、SSE 与终端 WebSocket 分别归 `request`、`responses`、`observations` 和 `terminal-sockets`。
- 每个 SSE、观察连接和终端连接各持有自己的 ctx；结束与关闭只清理原先归其所有的订阅、定时器和连接，不停止 Gateway 会话。
