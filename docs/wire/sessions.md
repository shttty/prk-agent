# 会话与公开形状

规则：[GEN-1](../contract.md)、[REQ-1](../contract.md)、[REQ-2](../contract.md)、[REQ-3](../contract.md)、[REQ-11](../contract.md)、[REQ-13](../contract.md)、[模块约定](sessions.md#约定)、[模块约定](../kernel-recovery.md#约定)、[REQ-9](../contract.md)、[REQ-8](../contract.md)、[REQ-10](../contract.md)。
## Published shapes and identities

见 [会话快照与读取错误](session-snapshots.md)，包含 `WorkbenchSnapshot`、`SessionReadIssue` 和单会话快照。

## 旧会话身份迁移

停止 Gateway 和 QQ 并备份数据后，运行 `node scripts/migrate-session-id.mjs --home /绝对路径/PRK-home --qq-state /绝对路径/QQ-state`；两条路径均须显式指定。脚本使用配置的 `session.historyDir`，把受管会话及其引用、终端绑定和 QQ 选择迁为原生 ID；QQ 的 TOML 配置须另行改为 `prk.session`。旧引用无法对应唯一 ID 时会列出记录并在写入前退出；写入阶段发生 IO 错误时从备份恢复后再试。

此步骤只迁移身份，输出仍为 v3 绑定。继续按 [升级顺序](../../INSTALL.md#旧会话升级归档原生设置与引用) 完成 pi-env 的 v4 转换，再预检并执行 `scripts/migrate-archive.mjs`，最后启动新版。

## Methods

Target configuration methods 见 [targets](targets.md#target-methods)；native actions 见 [native](native.md#methods-exact-parameters-and-results)。
Tool / skill / kernel / workspace 方法按 [HTTP topic index](http.md#topical-endpoints) 分组。

| Method | Parameters | Result |
| --- | --- | --- |
| `workbench` | `{}` | `WorkbenchSnapshot` |
| `modelCatalog` | `{}` | `{models,defaultModel?,defaultThinkingLevel?}` |
| `modelDefaultsGet` | `{}` | [ModelDefaultsSettings](#model-defaults) |
| `modelDefaultsSet` | `ModelDefaultsChange` | [ModelDefaultsSettings](#model-defaults) |
| `kernelExecutionGet` | `{}` | `KernelExecutionSettings` |
| `kernelExecutionSet` | exactly `KernelExecutionSettings` | `KernelExecutionSettings` |
| `toolTitleGet` | `{}` | `{enabled:boolean}` |
| `toolTitleSet` | exactly `{enabled:boolean}` | `{enabled:boolean}` |
| `soulGet` | `{}` | `SoulView = {configured:boolean,path:string,content:string,revision:string,maxBytes:number}`; `path` is the configured path resolved against the PRK home, `revision` the SHA-256 of the text (`""` when the file is missing, which reads as empty) |
| `soulSave` | exactly `{content:string,revision:string}` | `SoulView` after an atomic replace; a symbolic link at `path` is kept and the file it points to is replaced |
| `metricsGet` | `{}` | `MetricsView = {enabled:boolean,host:string,port:integer,url:string\|null,error:string\|null}`; `url` is `http://<host>:<port>/metrics` (IPv6 in brackets) while the Gateway's listener is up, `error` the start failure of an enabled endpoint (cleared by the next successful `metricsSet`) |
| `metricsSet` | `{enabled:boolean,port:integer 1024..65535,host?:string}`; `host` must be an IP literal, absent keeps the current one | `MetricsView` after the listener was replaced and `config.toml` written atomically (old listener closed first, new one bound, old host:port bound again on failure); `CONFLICT` when the host or port cannot be bound (listener and file stay as they were) or `config.toml` changed while the call ran; `INVALID_REQUEST` for any other shape and no write |
| `createSession` | `{target,cwd?,label?,project?:{id,name}|{name}}` | `CreatedSession` |
| `state` | `{sessionId}` | `SessionHostSnapshot` |
| `messages` | `{sessionId}` | `{sessionId,streamId,sequence,messages}` |
| `history` | `{sessionId}` | `{session,snapshot,readOnly:true}`；该会话的已保存记录 |
| `sessionPrompt` | `{sessionId}` | `{sessionId,latest,previousAt,diff}`，见 [prompt](#prompt)；只读，不唤醒 |
| `sessionPromptPart` | `{sessionId,part:"tools"\|"messages"\|"raw",offset?,limit?}` | 最近一次请求的完整一部分，见 [prompt](#prompt)；只读，不唤醒，没有记录时 `NOT_FOUND` |
| `send` | `{sessionId,requestId,message,queue?,mode?,references?}` | admission / native result |
| `sendStatus` | `{sessionId,requestId,streamId}` | `{requestId,status:"queued",code}` \| `{requestId,status:"accepted",operationId}` \| `{requestId,status:"handled"\|"refused"\|"unknown"}`，见 [send status](#send-status) |
| `cancel` | `{sessionId,operationId,cell?:{kernelId,cellId}}` | `{operationId,status:"requested"\|"already_complete"\|"not_found",returnedMessages}` |
| `kernelInterrupt` | `{sessionId,kernelId,cellId,cellOnly?}` | `{kernelId,cellId,status:"requested"\|"not_found",returnedMessages}`；`cellOnly:true` 不停止模型轮次或清除输入队列 |
| `kernelResult` | `{sessionId,cellId,imageIndex?}` | `{sessionId,...cellDelivery,result?}`，[字段与对账](kernel.md#execution-and-callbacks) |
| `renameSession` | `{sessionId,label}` | `ManagedSessionSnapshot` |
| `createProject` | `{name,defaultTarget?,defaultCwd?}` | `ProjectSnapshot` |
| `updateProjectDefaults` | `{projectId,defaultTarget?,defaultCwd?}` | `ProjectSnapshot` |
| `assignProject` | `{sessionId,project:{id,name}|null}` | `ManagedSessionSnapshot` |
| `renameProject` | `{projectId,name}` | `{ok:true}` |
| `reload` | `{sessionId}` | `{reloaded:true}` |
| `closeSession` | `{sessionId}` | `{closed:true}` |
| `shutdown` | `{}` | `{closed:true}` |

规则：[模块约定](native.md#约定)、[WEB-5](../contract.md)、[GEN-7](../contract.md)、[WEB-7](../contract.md)、[WEB-9](../contract.md)、[WEB-8](../contract.md)、[模块约定](../configuration.md#约定)。
`KernelExecutionSettings` 为 `{asyncExecution:boolean,defaultCellMode:"thread"|"async"|"isolated"}`。两者独立：`asyncExecution` 控制前台等待是否可 yield，`defaultCellMode` 是后续 Python cell 的默认模式，不覆盖显式模式或顶层 await（[WEB-32](../contract.md)、[执行选路](kernel.md#execution-and-callbacks)）。
Model entries：`{value,label,provider,thinkingLevels,contextWindow}`，`value` 为 `provider/id`。
`createSession.label` 会 trim；省略或空白不写入 SDK 标题。快照与归档省略未设置的 `label`；工具结果与通知省略未设置的 `sessionName`。
`createProject` 与 `updateProjectDefaults` 将项目记录持久化在 `<projectsDirectory>/<id>/project.json`（含 `archived`、`defaultTarget?`、`defaultCwd?`）。名称 trim 后必须非空且不与任何活跃项目重名；设置 `defaultCwd` 必须同时提供有效配置的 `defaultTarget` 且为绝对路径，传 `null` 或省略则留空／清除。修改默认设置只影响后续新建会话，绝不修改已有会话（[WEB-57](../contract.md)）。
`createSession.project` 省略为未归类；`{id,name}` 选择项目，`{name}` 由 Gateway 分配项目 id。名称 trim 后复用活跃项目唯一性校验；非法项目在创建 SDK 文件前拒绝（[WEB-57](../contract.md)）。同次请求先写项目归属，再启动运行时并返回带项目的会话行与快照。
`assignProject` 同时设置指定会话和按当前 owner 递归找到的未归档子会话；`project:null` 将同一棵树移回未归类。只返回指定会话；每个受影响的会话各发一条 `session_project_assigned`（[WEB-65](../contract.md)）。
`renameSession.label` 是 1–200 字符、无 control characters 的非空文本，保存前 trim；请求边界见 [WEB-47](../contract.md)。忙碌／休眠／关闭但未归档的受管会话均可重命名；返回 `ManagedSessionSnapshot`，集合事件先于结果，见 [WEB-46](../contract.md)。
`renameProject`（`POST /api/projects/:projectId/rename`，body `{name}`）支持含 0 会话空项目在内的全部活跃项目，保留项目 id，名称 trim 后与创建项目共用活跃唯一性校验。更新 `project.json`，为各未归档和已归档成员追加项目条目（不改写既有 JSONL 行），并对活跃项目发布 `project_changed`。
Web 的新建会话与所属项目对话框共用不可输入的项目下拉（来源为工作台活跃 `projects` 列表）；空选择表示未归类。通过独立模态框确认的新项目先选入下拉，随会话提交保存；左侧新建菜单中的「新建项目」则直接调用 `POST /api/projects` 立即落盘空项目。
Gateway 启动时加载 `<projectsDirectory>/*/project.json` 并仅补写缺失的记录（仅含归档成员的旧项目标记 `archived:true`，时间取最早会话 header `timestamp`）。工作台快照通过 `projects` 下发全部活跃项目（含 0 会话空项目），会话行仍带 `projectCreated`。

活动会话的 `requiresReload` 也比较启动时与当前的项目 `{id,name}`。项目变更通过集合行更新该标志，不自动重载，也不插入消息。重载后项目与记忆层一起生效。
普通 send admission：`{accepted:true,requestId,operationId,sessionId}`。
[REQ-47](../contract.md) 等待准入：`{accepted:true,queued:true,code:"compacting"|"starting",requestId,sessionId}`。手动压缩或无操作且 SDK 在压缩为 `compacting`，无操作且 SDK 忙于启动为 `starting`。此时无操作 ID，不属于可取回的 SDK 队列。`sendStatus` 同期答 `queued` 和原码；后续 `request_accepted` 以相同 `requestId` 给出实际 `operationId`，等待失败发 `request_rejected`（`details.code` 为拒绝原因码，见 [结果与可用性代码](native.md#result-and-availability-codes)），无重放。
拒绝：`{accepted:false,requestId,error}`。

### Prompt

`sessionPrompt {sessionId}`（`GET /api/sessions/:sessionId/prompt`，无 query，attach `prompt --session ID`）返回该会话运行时最近一次真实模型请求的投影，与它之前的一次相比的差异。数据来自 Pi 公开事件 `before_provider_request`（只读，不返回替换值）。运行时在内存里只留**最新一次**不同请求的完整请求体（图片等 base64 换成占位，见下）；上一次在新请求到来、比较完成时即丢弃，只剩比较结果里的文本窗口。不落盘、不进会话 JSONL。休眠、关闭或从未发过请求的会话没有运行时记录，读作 `{sessionId,latest:null,previousAt:null,diff:null}`，不会被唤醒；重载保留记录。

```json
{ "sessionId": "…",
  "latest": {
    "at": "ISO time", "provider": "relay", "model": "relay", "api": "openai-completions", "shape": "chat",
    "seq": 4, "payloadKeys": ["model", "messages", "tools", "…"], "payloadChars": 22921,
    "system": { "text": "…", "chars": 19350,
      "sections": { "baseChars": 0, "entries": [{ "key": "kernel", "chars": 4074, "start": 0 }, { "key": "gateway_calls", "chars": 637, "start": 4076 }] } },
    "tools": [{ "name": "kernel_code", "descriptionChars": 512, "parametersChars": 624 }],
    "messages": { "count": 3, "chars": 160 },
    "repeats": 0 },
  "previousAt": "ISO time",
  "diff": {
    "modelChanged": false,
    "system": { "changed": false, "chars": { "before": 19350, "after": 19350 } },
    "sections": { "added": [{ "key": "ask", "chars": 349 }], "removed": [], "changed": [{ "key": "kernel", "before": 4074, "after": 3890 }] },
    "tools": { "added": [], "removed": [{ "key": "kernel_read", "chars": 505 }], "changed": [], "reordered": false },
    "messages": { "before": 1, "after": 3, "commonPrefix": 1, "prefixStable": true, "firstChange": null } } }
```

- 投影只含大小、名称与 `system.text`；工具与消息正文走下面的分段读取。`seq` 是该请求在本运行时发出的全部请求（含相同重放）中的序号，从 1 起；`at` 是抓取时间。`payloadKeys` 只有顶层键名。请求头、API key、URL 与 query 不在 `before_provider_request` 载荷里，因此从不进入记录。
- 完整请求体是 provider 载荷的深拷贝，按各 api 的 JSON 形状原样保留（system、工具声明的 description 与 input schema、各 content block、`cache_control`）。base64 媒体不留原文：`data:` URL 字符串、`{media_type|mimeType,data}` 的 `data`、Bedrock 的 `bytes` 都换成 `{mime,bytes,sha256}`（`bytes` 为解码后字节数，`sha256` 为十六进制前 12 位）。休眠、关闭即随运行时清空；重载保留。内存约等于一份请求体的对象树：字符串与会话历史共用引用，样例见 [design notes](../design-notes.md)。
- `shape` 为 `chat`（openai-completions、mistral-conversations）、`responses`（openai-responses、azure-openai-responses、openai-codex-responses）、`anthropic`、`google`（google-generative-ai、google-vertex）或 `bedrock`。其他 api（如 `pi-messages`）`shape:null`，`system`、`tools`、`messages` 均为 `null`，只有大小与键名；某字段不在已知位置也读作 `null`，不猜。`messages` 不含开头的 system／developer 条目。
- `system.sections` 仅当该 payload 的系统文本与同一轮 `context_with_system` 最终结果渲染出的文本逐字相等时给出（`entries` 按 Pi 渲染顺序，`baseChars` 为各节之前的正文，`start` 为该节在 `system.text` 里的起点，全文是 `text.slice(start, start + chars)`）；provider 另加前缀（如 Anthropic OAuth）或改写文本时为 `null`。
- `diff` 在第二个不同请求出现后才有。`sections`、`tools` 的 `changed` 为 `{key,before,after}`（工具的大小是描述加参数字符数）；`reordered` 表示共有工具的相对顺序变了；`messages.prefixStable` 表示前一次的全部消息按原样仍是这一次的前缀（提示缓存关心的稳定性）；比较前去掉各条消息里的 `cache_control` 标记（provider 把它挪到新的最后一条，不算消息变了）。`prefixStable:false` 时 `messages.firstChange` 是第一条不同的消息 `{index,offset,before,after}`：`index` 从 0 起（等于 `commonPrefix`），`before`/`after` 为 `{chars,text}`，该侧没有这一条（这次更短）时为 `null`。`text` 是该条消息的缩进 JSON，两侧都从同一个 `offset`（第一个不同字符前约 200 字符）起各取至多 2000 字符；`chars` 是整条的长度。下一次请求到来时立即比较，之后只留这一条的截取文本。
- 与前一次完全相同的请求（缓存预热重放、重试）只累加 `latest.repeats`，不顶替也不产生 diff；它仍计入 `seq`，并照常通知。
- `sessionPromptPart`（HTTP `GET …/prompt/tools`、`…/prompt/messages?offset=&limit=`、`…/prompt/raw`）读最新请求的完整一部分，同样只读、不唤醒；没有运行时或还没发过请求时 `NOT_FOUND`。结果都带 `{sessionId,seq,at,shape}`，`seq` 与 `/prompt` 的 `latest.seq` 对不上说明中间又发了新请求，应重取。
  - `tools`：`{tools:[{name,exposure,declaration}]}`，`declaration` 是载荷里该工具的原样条目（chat 的 `{type:"function",function}`、Anthropic 的 `{name,description,input_schema,…}` 等；Google 为 `functionDeclarations` 的元素）。`exposure` 是会话注册的 Pi `ToolExposure`（如 `kernel_code` 为 `model-only`，缺省按 SDK 为 `direct`），载荷里有而会话不认识的工具为 `null`。形状未知时为空数组。
  - `messages`：`{total,offset,turnStart,messages,outline}`。`messages` 是载荷里不含开头 system/developer 条目的会话条目原样切片，`offset` 从 0 起；超过末尾得空页。`limit` 默认 50、至多 200，`offset`、`limit` 只对 `messages` 有效，其余值为 `INVALID_REQUEST`。`outline` 与 `messages` 逐项对齐：`{role,kinds,chars,cache,turn}`（`kinds` 为各 block 的类型；`cache` 为带 `cache_control`/`cachePoint` 标记；`turn` 为用户输入而非工具结果）。`turnStart` 是末尾那一连串 `turn` 消息（用户提示及插件注入的隐藏消息）的第一条下标，没有时为 `null`。
  - `raw`：`{payload}`，整个请求体。Web 的「下载原始请求」保存该 `payload`。整体结果受 `limits.outputBytes`（默认 8 MiB）限制，超出得 `TOO_LARGE`。
- 每记录一次请求，运行时的宿主流发一个 `state_changed`，`details:{prompt:{requests}}`（该运行时请求总数）；快照的 `prompt` 字段同值。通知只带计数，客户端据此重取，不轮询；没有新请求就没有该通知。
- 事件覆盖：Pi 在 `onPayload` 回调里发出 `before_provider_request`，pi-ai 的 `anthropic-messages`、`azure-openai-responses`、`bedrock-converse-stream`、`google-generative-ai`、`google-vertex`、`mistral-conversations`、`openai-codex-responses`、`openai-completions`、`openai-responses`、`pi-messages` 都调用它；`faux` 测试 provider 与不转发 `options.onPayload` 的自定义 api 不触发。压缩与摘要请求不走该回调，不被记录。

### shake 插件

`/shake [images|thinking] [keep=N] [block=N]` 是内置插件命令。用 `send` 的 `auto` 模式发送，按扩展命令路径接纳；只在 SDK 空闲时改动历史，不调模型。反馈通过插件通知返回一行（`details:{reason:"shake-applied",count,tokensSaved}`、`details:{reason:"shake-empty"}`，或 `UNAVAILABLE` / `BUSY` / `INVALID_REQUEST` 分别带 `details.reason` 为 `shake-disabled` / `shake-busy` / `shake-usage`），操作终态由 `operation_completed` 发布。随后的轻量 `snapshot` 包含分支锚点和最新上下文用量，历史页保留原文、不插入分隔线。关闭 `shake` 组后命令拒绝执行。

同组的 `entry_read({entry_id, offset?})` 只读调用方 SDK 会话的当前分支；返回应用 context edit 前的正文。不存在或不在当前分支的 ID 均返回 `NOT_FOUND`。不接收会话 ID。

文本每页至多 16,000 个 Unicode 码点。`offset` 从 0 起；有下一页时返回 `nextOffset`。图片只随第 0 页返回，最多 8 张、base64 合计 1 MiB，超限时报告省略张数。直接调用返回标准图片内容；`gateway.entry_read` 返回 `{text,nextOffset?,images?,imagesOmitted?}`，cell 可用已有的 `display` 显示图片。

### Send status

规则：[REQ-6](../contract.md)、[REQ-7](../contract.md)、[REQ-8](../contract.md)。
Gateway 进程在内存里按会话记下每个 send `requestId` 的去向：在途、`queued`（原请求等待 SDK 准入）、`accepted`（输入被接纳，带 `operationId`）、`handled`（斜线命令已作答，未作为输入接纳）、`refused`（拒绝或抛错；send 只在接纳前抛错）。记录跨休眠、唤醒和宿主换代保留，随 Gateway 进程结束；每会话最多 1024 条，超出丢最早的一条。
同一 `requestId` 已在途、排队、已接纳或已作答时，再次 `send` 不执行，返回 `{accepted:false,requestId,error}`；只有 `refused` 的可以重试。
`sendStatus` 回答发送端未收到回执的 send：在途的等它结算后再答。本进程没见过的 `requestId` 先记为撤销再答 `refused`，此后该 `requestId` 的 `send` 一律拒绝，所以 `refused` 不会再变；`streamId` 是发送时所看的会话流，不属于本进程（Gateway 重启过，旧进程可能已接纳）或该会话丢过记录时答 `unknown`，不撤销。查询不唤醒会话。
浏览器保留未确认的发送，先比对快照中的当前操作和最近终态；没有证据才查 `sendStatus`。旧流返回 `accepted` 时直接撤下旧气泡；同流返回 `accepted` 但操作 ID 与当前快照不符时，只重开会话订阅。权威快照到达后，已接纳气泡只保留给仍在运行的操作，不等旧终态出现在有限的 `recentOperations` 窗口。`unknown` 仍保留供手动处理；「重新发送」先查 `sendStatus`，只有 `refused` 才用新 `requestId` 发送同一文本。
`cancel` 只接受仍为当前的 `operationId`；省略 `cell` 则只取消该轮，不代选后台 cell。指定 `cell` 时，仅在代次和 ID 均匹配的情况下定向停止该项。后台 cell 的 ask 不随 SDK 整轮取消一起关闭。
`kernelInterrupt` 要求显式的代次与 cell ID，不匹配返回 `not_found`。`cellOnly:true` 不动 SDK 轮次或输入队列。省略或设为 `false` 时，可停止受理时同一宿主操作；无宿主操作时也可按所选 cell 停止原生 SDK 轮，并通过 `returnedMessages` 返回清出的用户排队文本，不生成操作 ID 或操作事件。已结算的 cell 若还有其他活项，只标记该 cell 的停止，不附带停原生轮；重入后的替代操作或 cell 不继承旧停止。两种停止入口都不唤醒休眠会话，`requested` 不代表退出已确认。
`mode:"auto"` 经 native slash dispatch；`mode:"plain"` 作为普通文本。`background` 表示会话没有自己的运行，但仍有活跃的 kernel cell、模型终端命令或未归档的活跃受控后代。用户 `send`、对端收件箱和 `/compact` 都可运行，按新操作进入 `running`；休眠回收、重载、恢复及其他只接受 `idle` 的操作不得把 `background` 当空闲。
运行时启动拒绝包含 `UNAVAILABLE` 与 `details:{submitted:false,stage:"kernel"|"wake"}`，有原错误原因时直接携带其 `reason` 和参数，否则显示 `message`。唤醒时实例环境自动下发失败改用 `DEPLOYMENT_FAILED`，`message` 只是一句不带堆栈的原因（见 [实例环境下发](targets.md#实例环境下发p6)）。

References：`{type,source,target,sessionId,path,...}`。Target-file reference 的 Python MIME 为 `text/x-python`，JavaScript MIME 为 `application/javascript`；正文加 reference 展开受 `limits.augmentedMessageBytes`（320 KiB）限制，encoded request/framing 受 1 MiB 限制。

### 编辑器引用

`send.message` 只含用户正文。直接发送与运行中补充均允许只发引用或已上传附件，此时 `message` 为 `""`；没有引用或附件时，正文必须含非空白字符。Web 的 `@` 选目标文件，`@@` 选会话，引用和上传路径按编辑顺序放在 `references`。`offset` 从零起，文本按 UTF-16 码元计，每个先前对象占一位；省略表示追加到末尾。不得越界、倒序或切开代理对。正文、引用与附件沿用同一份会话草稿和发送回执。

整条和划词引用均为 `{type:"message",source:"user",text,name?,sessionId?,entryId?,offset?}`；`text` 是用户提交的内容，没有修改前副本。`sessionId` 和 `entryId` 同时出现，定位源会话的原生条目；尚无持久条目时只保留引文，不提供回跳。定位只读当前分支，不改变来源会话的叶节点。

Gateway 将引用依次展开为独立块，块间两个 LF。末尾 `[prk-parts …]` 记录正文长度、各块长度、类型、位置与来源（长度按 UTF-16 码元），同本次消息进入模型和 SDK 会话记录。普通文本不带目录；正文含保留分隔符时加一层空目录。Web 只解一层，未标记或边界不完整时显示 SDK 实际原文。队列取回只恢复 SDK 返回的内容，无法撤销插件对输入的改写。再次发送按当时的文件和会话状态重新展开。
### 会话引用

`send.references[]` 接受 `{type:"session",source:"user",sessionId,name?,offset?}`。外层 `sessionId` 仍是收件会话，引用 ID 指向同一 Gateway 管理的另一未归档会话；缺失、失效、自引、重复或自动模式下的斜线命令均拒绝。`name` 只供显示，不能指定快照标题或内容。Web 候选和拖放复用会话列表，不另查历史。

Gateway 准备本轮输入时只读源当前分支，不唤醒源。将源 ID、当前标题、最新压缩摘要和 SDK 当前投影中的 user/assistant 纯文本（含压缩保留段，遵循上下文编辑）放在 `[session-reference …]` 块中，排除工具、思考及嵌套引用。含头尾每块最多 16,384 个 UTF-16 码元，所有会话块平分 65,536 个码元的总预算，优先保留最近对话；截断且有可展开的原文锚点时，头部给出 `session_expand(ref="session:<sessionId>:<entryId>")`，两段 ID 分别用 `encodeURIComponent` 编码。快照随本轮用户消息一次落账，重放历史不重新解析引用，不改系统提示。

### 附件引用

输入框附件先经 [上传库](workspace.md#上传库) 存到会话所在目标机，`send.references[]` 只传 `{type:"browser-upload",source:"browser",path,offset?}`。有已上传附件时允许空正文。Gateway 为每个附件写入单独的路径行：

```
[prk-attachment path="/home/u/.cache/prk/uploads/files/<uploadId>/<文件名>"]
```

`path` 是 `JSON.stringify` 编码的绝对路径。模型需要时自己 `read(path)`。Web 仅将目录中的上传块显示为附件，png/jpeg/jpg/gif/webp 通过 `files/image` 展示缩略图，其余显示文件名徽章。取回时可恢复上传路径和文件名，不保存二进制，不重新上传。

## Recovery and runtime

规则：[KER-8](../contract.md)、[KER-9](../contract.md)、[KER-11](../contract.md)、[REQ-13](../contract.md)、[LIFE-5](../contract.md)、[REQ-14](../contract.md)、[REQ-15](../contract.md)。
`recoverSession {sessionId,mode:"auto"|"new",target?,cwd?}` → `CreatedSession`；new 必填 target，auto 不得更换执行选择。
`recovery.status` 为 available|unavailable|new，附 message；目标连接失败附 code:"TARGET_UNREACHABLE"。
Collection events：`session_recovered`、`session_recovery_failed`。
Close cleanup 无法确认的错误为 `UNAVAILABLE`，附 `details:{closed:true}` 与可能残留 kernel binding。

详见 [kernel recovery](../kernel-recovery.md) 与 [kernel death](../kernel-death.md)。

## Archive

规则：[模块约定](sessions.md#约定)。
| Method | Parameters | Result |
| --- | --- | --- |
| `archivePreview` | `{sessionId}` | `{root,sessions,retained}` |
| `archiveSession` | `{sessionId,confirm:true}` | `{ok:true}` |
| `archiveProjectPreview` | `{projectId}` | `{projectId,sessions,retained}` |
| `archiveProject` | `{projectId,confirm:true}` | `{projectId,archived,unarchived,error?}` |
| `unarchive` | `{group}` | `{ok:true}` |
| `purgeArchive` | `{group,confirm:true}` | `{ok:true}` |
| `manageSession` | `{sessionId,action:"transfer",owner}` / `{sessionId,action:"upgrade"}` | `{ok:true}` |

项目批量归档见 [WEB-56](../contract.md)：从该项目全部未归档会话合并现有派生计划，按原生 sessionId 去重；`sessions` 条目为 `{sessionId,label?,state,owner,lifecycle?,phase?}`，保留当前 owner（可指向集合外）；`retained` 同形且附 `createdBy`，排除已在 `sessions` 内的条目。活跃空项目的未归档成员为空时返回空集合。
执行仍调用单会话归档及其级联；首个错误后停止。`archived` / `unarchived` 按最终持久归档状态划分此次集合，即使单次级联部分完成后报错也如实返回；`error` 为 `{code,message}`。全部成功时将 `project.json` 标记 `archived:true` 并发布 `project_removed`（支持 0 会话空项目直接归档移除），遇错则保持活跃。项目目录与项目文件保留；后续 `unarchive` 还原该项目成员时自动重新激活并发布 `project_changed`。


`WorkbenchSnapshot.archive` newest-first entries：

```ts
{group,label?,at,sessions:[{
  label?,sessionId,owner,lifecycle?,kernelOrphan?,
  target?,cwd?,projectId?,projectName?
}]}
```

Collection events：`session_archived`、`session_unarchived`、`session_purged`。

集合事件只携带变化的那一行（[WEB-51](../contract.md)），客户端按行 upsert / delete，不重取 `workbench`：
- `session_derivation_changed`、`session_renamed`、`session_unarchived`、`session_recovered`、`session_recovery_failed`、`session_project_assigned`：`details.session` 为该会话当前的 `ManagedSessionSnapshot`（无法读取时省略）。
- `session_project_renamed`：`details.session` 为改名后的未归档会话行；`archive_group_updated`：`details.archiveGroup` 为变化的归档组行，不移除当前会话。
- `project_changed`：`details.project` 为最新的 `ProjectSnapshot`（新建、重命名、更新默认设置或重新激活活跃项目时发布）；`project_removed`：`details.projectId`（项目归档移除时发布）。
- `session_archived`：`details.group` 与 `details.archiveGroup`（该归档组当前整行，形状同上）；客户端删除会话行、替换该组。
- `session_unarchived`、`session_purged`：`details.group`；Gateway 先处理完整组再逐成员发事件，客户端收到即删除该组；unarchive 另带各成员的 `details.session`。
- 变更请求只确认结果：`renameSession`、`assignProject` 返回单行，`archiveSession`、`unarchive`、`purgeArchive`、`manageSession` 不返回工作台；HTTP `archive` 返回 `{ok:true}`。其他页与发起页都从集合事件更新。
恢复组中的 missing/archived owner 对应 `gateway-derived-detached`。

## Session tools and inbox delivery

Rules: [REQ-23](../contract.md), [REQ-24](../contract.md), [REQ-25](../contract.md), [REQ-26](../contract.md), [REQ-27](../contract.md), [REQ-28](../contract.md), [GEN-9](../contract.md), [REQ-39](../contract.md), [REQ-40](../contract.md), [REQ-41](../contract.md), [REQ-42](../contract.md), [LIFE-26](../contract.md).

The session tools are `session_spawn`, `session_send`, `session_result`, `session_list`, `session_manage`, `session_open`, `session_subscribe`, `session_read_tool`, and `entry_send`; code mode exposes the same available names through `gateway.*`. They belong to the internal `sessions` plugin (`group:tools:package:<inline:sessions>`), whose tools follow normal plugin lazy defaults. To keep spawn/send/result resident and list/manage hidden but discoverable in direct mode, set the two [global lazy switches](../configuration.md#tool-declaration-lazy-loading).

- `session_spawn({context,tasks:[{task,label,role?,target?,cwd?,lifecycle?,...}]})` returns `{children:[{index,sessionId,sessionName?,taskId}],errors:[{index,error}]}`. Omitted `role` selects `task`; [role and depth checks](native.md#session-tools-and-control) apply to every task. Admission is not completion. sessionId is the only routing identity; sessionName is display text; taskId identifies the submitted task. Retain admitted children after partial failure and never replay the batch. Children use the selected instance's Python; no per-session interpreter selection exists. Main sessions follow their effective delegation policy's `spawns` list (default `triage`: `small`/`research`; empty list disables `session_spawn`), and still cannot accept transferred external children.
- `session_send({to,message,delivery?,replyTo?,expectReply?})`: `to` is a native `sessionId`. `delivery` is `steer`, `followUp`, or `abort`; when omitted, reporting from a subordinate to a strict superior (`canControl(to,from) && !isMain(from)`) defaults to `followUp`, while superior-to-subordinate and peer-to-peer default to `steer`. Explicit `delivery` always wins. Admission returns `{id,to,accepted:true,pending,delivery:"delivered"|"queued",expectReply}` without waiting for execution or a reply. This return `delivery` is admission status, not the requested scheduling mode or proof that the message was saved. `delivered` means PRK admitted an idle recipient’s custom operation; `queued` means it accepted the message into the peer inbox. `pending` counts all inbox members not yet committed, including an initial batch whose native entry has not been written.
  New messages to uncontrolled sessions require `expectReply:true` (the default). A `replyTo` must identify a question from the target to the caller, still in the Gateway’s bounded `rememberedRepliesMax` window and not yet answered. Only successful admission consumes the reply. Restart or eviction expires the ID.
- Busy `steer` enters at `turn_end`; `followUp` uses the SDK whole-run boundary; `abort` cancels the current operation/tool, preserves the kernel, and admits the message plus accumulated peers as a new run. Idle recipients start a new run in all modes. Only abort requires control.
- `session_list({})` returns reachable sessions, including the caller, with `{sessionId,sessionName?,state,parentSessionId,pendingParentSessionId?,self?:true,main?:true,subscribed?:true}`. Only the caller has `self: true`. The parent is the current owner's native ID, or null for top-level sessions; the pending parent is omitted when absent. Only main sessions have `main:true` in `session_list`; `space_status().sessions[]` carries the managed row’s `main` boolean. The compact list does not include a worker routing name, capability, creator, project or derivation object.
- `session_list({sessionId,limit?,beforeEntryId?})` returns `{sessionId,sessionName?,state,parentSessionId,main?:true,subscribed?:true,attention?,kernel?,phase?,role?,result?,recent,nextBeforeEntryId?}` from the authoritative branch (`getBranch()`) plus in-progress `streamingMessage` without waking sleeping targets. `limit` defaults to 6 (max 50) grouped by native entry with `beforeEntryId` backward paging; each `recent` item carries `{role,text,entryId?,toolCallId?,toolName?,isError?,truncated?:true,status?:"running"}`.
- `session_read_tool({sessionId,toolCallId,part?,offset?})` reads full tool arguments/results (including live partial output and malformed `argumentsError`) under the same read-only authority as targeted `session_list`, paged at 16,000 Unicode code points with at most 8 images / ≤1 MiB base64 on `offset === 0`.
- `session_subscribe` accepts `{action:"subscribe",sessionId,events?}` | `{action:"unsubscribe",sessionId}` | `{action:"list"}`. Any other managed, readable, unarchived session is eligible, across projects and owner chains. The subscription grants no inspection or control. Subscriptions persist in `<PRK home>/session-subscriptions.json` across ownership changes; direct user `send` to the target silently clears its watchers on acceptance. Archive/destroy notifies eligible watchers before removing both inbound and outbound subscriptions.
  Notifications begin with `[session status / target=<sessionId> / event=<event>]` (insert ` / no-result` before `]` for `idle_without_result`), then a newline and JSON. Controlled `stopped` notices include the OperationCompletion `error` object when available. Notifications use `followUp` with `expectReply:false`. Each edge (`idle`/`blocked`/`stopped`/`kernel_exited`/`closed`/`archived`) carries `{sessionId,sessionName?,at,event,state}` plus `asking` for blocked or `unsubscribed` for archived. Only current controllers at notification dispatch get the last reply (≤800 chars + `lastReplyEntryId` or `lastToolCall`), outcome, question or failure details. Child failure and empty-idle reports still deduplicate against subscriptions.
  A turn triggered solely by automatic status notices updates state and Web observers without notifying other sessions of its wait, failure or idle (including the owner's background edge for a child handling a notice). Admitted user input or a committed ordinary peer message in the turn restores normal reporting. Explicit messages and result delivery remain independent.
- `session_result({summary,artifacts?,output?})` validates assigned outputSchema before saving. The current parent's `gateway-derived-receipt` records `{child,taskId,result,sessionId}`; `result.id` identifies the result and `sessionId` identifies that receipt's recipient. Receipt recording makes the child `phase:"delivered"`. Result bodies start with `[child result / child=<child> / task=<taskId> / result=<resultId>]`, then a newline and JSON `{child,taskId,result}`. The result enters the parent's inbox via directional delivery (`followUp` for child→parent). A temporary child allows one distinct result and is stopped and archived on delivery; a persistent child may submit multiple distinct results across rounds (each generating a new `resultId`, fresh patch artifact, and parent receipt; only exact repeats of the latest result are idempotent). When a controlled child truly settles to `idle` after a completed run without calling `session_result` during that run, the host notifies its owner via `followUp` (deduplicated against explicit `idle` subscriptions). When a parent wakes or recovers, Gateway scans its unarchived direct children. If any are pending, one hidden `gateway-internal-notification` starts a managed turn (or uses Pi follow-up if busy), without waiting for the model before returning the wake or recovery response. The parent model decides for each child whether to resume via `session_send` or clean up via `session_manage` with `action:"destroy"`, and briefly explains why. Sibling children and same-project top-level sessions receive full peer roster updates (`gateway-peer-roster`) appended to fresh user or peer input only when members or labels change.
  Receipt delivery does not interrupt the submitting run. A temporary child waits for the host's operation_completed boundary, after Pi agent_settled and waitForIdle, before stopping and archiving. Successful result submissions finish as completed without hosted-handler AbortError; persistent/user lifecycle handling is unchanged.
- For an unfinished child, a Gateway-admitted operation ending as `failed`, `cancelled` or `unknown` emits one no-reply steer message to its current owner. Body: `[child run failed / child=<sessionId>]` followed by a newline and `{sessionId,sessionName?,operationId,type,summary,error?}` (`type` is the terminal status; `summary` is bounded to 500 characters; `error` is the OperationCompletion error object). Automatic provider retries do not produce notices. The owner’s own abort, deliberate archiving and Gateway shutdown are excluded. The normal inbox wakes idle/sleeping owners; refusals are logged without replay. A lost Gateway cannot deliver or replay its in-memory notices. The child remains unfinished and can still be steered, inspected, destroyed or finish with `session_result`.
- An unfinished child's kernel entering `failed` or `unavailable` on unexpected generation loss emits the same no-reply failure notice with `{sessionId,sessionName?,kernelId,kernelState,type:"failed",summary}`. The reason has the same 500-character bound. Send it at most once per kernel generation; deliberate retirement (including restart and close) does not send it. The operation's own terminal notice is independent.
- `session_manage` inputs are a strict union: `{action:"destroy",sessionId}`, `{action:"transfer",sessionId,to}`, `{action:"accept",sessionId}`, or `{action:"project",sessionId,project:string|null}`. Both `sessionId` (the subject) and `to` (the recipient) are native Pi session IDs; a project string names the project using existing membership semantics. Destroy follows the current owned subtree. Transfer only sets pendingOwner and sends an inbox offer; accept changes owner, preserving createdBy/task/history. PendingOwner may accept only its addressed offer and gains no other control.
  Gateway、持久派生关系及模型调用均只使用原生 `sessionId`；旧槽位名由一次性迁移脚本处理，不提供双键解析。

All managed actions other than directed acceptance require main or owner-chain ancestor control; errors explain the refusal. User APIs bypass model authorization: `manageSession` directly transfers ownership or upgrades lifecycle, while `assignProject` sets membership. No legacy tool aliases or grant-destroy action remain.

Ordinary messages, results and transfer offers merge chronologically in one `session-messages` envelope. Each peer has a host/stream-local `arrival` ordinal assigned by receivePeer; it is not a cross-stream clock or a persistent ID. Inbox/SDK pending transport state is not durable and is never replayed. User cancellation retains its existing discard behavior; a session_send abort preserves pending peers instead.

Spawn accepts only `lifecycle:"temporary"|"persistent"`; omission uses `session.defaultDerivedLifecycle`. Temporary is for one-off work: after delivering its result it stops and archives, so no later steer or follow-up work can reach it. Persistent remains until its parent destroys it and can receive later additions or questions. Only the user can upgrade a derived session to independent long-lived `lifecycle:"user"`; models may suggest that upgrade but cannot perform it. Persisted `gateway-derived-session` metadata and published `DerivedSessionInfo.lifecycle` accept exactly `"temporary"|"persistent"|"user"`, with no legacy values.

Archive dialogs label only temporary sessions as 「临时」; persistent and user sessions have no lifecycle tag. The sidebar keeps the plain 「子会话」 badge for every derived lifecycle, including temporary.

## Model defaults

`ModelDefaultsSettings` 返回两组保存值 `{manual,automatic}`，每组为 `{model?,thinkingLevel?}`，不把回退结果写进空字段。`ModelDefaultsChange` 每次只写一组：`{manual:{model}}` 或 `{manual:{thinkingLevel}}` 单项更新 Pi 设置，`{automatic:{model?,thinkingLevel?}}` 整组替换自动默认，`{automatic:{}}` 清除两项。显式模型必须来自可用目录。保存不改已有会话。

`session_open` 才用自动默认；模型和思考档各自留空跟随手动，未配置时交给 Pi 选择。`session_spawn` 仍逐项按请求、角色、父会话选择。见[会话配置](../configuration/session.md#session)。

## Main space

Create a local main session with `createSession({main:true,target?,cwd?,label?})`. An omitted target selects the first configured local instance; omitted `cwd` falls back to `main.defaultCwd` then that target's cwd. New (non-cloned) main sessions inherit `[main]` defaults (`delegation`, `model`, `thinkingLevel`, `capabilities`). `project` is not accepted for main, and `assignProject` cannot change a main session's space. A user native new/clone/fork of main keeps its space. Non-main creation still requires `target`; omitting `project` leaves it unclassified.

Main membership lives in `<PRK home>/main-sessions.json`, a JSON array of native session IDs. Archiving preserves membership for unarchive; permanent purge removes the ID. Managed rows and session snapshots carry `main`; callers must not infer membership from entry bindings. Top-level main and ancestors control managed sessions; user ownership APIs still cannot attach a child to main.

`session_open({project,label,message,subscribe?})` is declared only to top-level user sessions. Omitting `subscribe` uses `main.defaultSubscribe` for main and `false` otherwise. `subscribe: true` persists the subscription before delivering the handoff (rolling back if handoff admission fails), returning `subscribed: true`. Use an existing active exact project name or `null` for unclassified; `main` is not a destination. The destination starts as an independent top-level session. Its working directory and instance come from the calling session for its own project or unclassified; for another project (including from `main`), the Gateway prefers that project's configured `defaultTarget` (if still present in configured instances) and `defaultCwd` (falling back to that target's default cwd when omitted), and otherwise falls back to an existing session of that project with a configured instance. The gateway immediately submits the handoff in the existing peer envelope naming the source session (at most 16 KiB UTF-8), then returns `{sessionId,sessionName?}`. If delivery is refused after creation, the error includes that session ID; inspect it before retrying. No ownership, entry rebind or handoff file is created.

## Gateway, CLI, and persistence lifecycle

规则：[GEN-1](../contract.md)、[LIFE-1](../contract.md)、[LIFE-3](../contract.md)、[LIFE-4](../contract.md)、[ORD-6](../contract.md)、[LIFE-18](../contract.md)、[模块约定](native.md#约定)、[模块约定](../configuration.md#约定)、[模块约定](targets.md#约定)、[模块约定](../configuration.md#约定)。
```sh
npm run gateway -- [--socket PATH] [--host HOST] [--port PORT]
npm run gateway -- --no-http          # socket only; --no-ui: API without the Web UI
```

Gateway flags：`--home`、repeatable `--extension`、`--no-skills`。
新建会话由 Pi 读取 agent 默认值并解析模型与思考档。`modelCatalog` 只报告仍可用的已保存默认模型，以及能从设置确定的思考档；没有已保存值或无法确定时省略对应字段。
attach 也接受 `--home`，与 Gateway 共用默认 socket path。
HTTP 监听地址的显式覆盖项是 Gateway 的 `--host` / `--port`（以及 `--strict-port`、`--no-ui`、`--no-auth`、`--no-http`）。

`attach` actions：`workbench`、`create --target INSTANCE_ID`、`reload-targets`、`watch-sessions`、`state`、`messages`、`prompt`、`watch`、`send`、`cancel`、`reload`、`close-session`；会话选择参数为 `--session SESSION_ID`。
`reload-targets` 使用 `{}`，没有会话 selector。

SDK custom records 承载 target、cwd、model、thinking、project、toolMode、derivation 元数据；执行 handle 不持久化。
配置及会话目录见 [configuration](../configuration.md)。

## Operational configuration and acceptance entrypoints

配置形状见 [configuration](../configuration.md)；运行说明与验收证据边界见 [design notes](../design-notes.md#运行与验收证据)。


## 约定

- Gateway 从 src/gateway/host/start-host.ts:createGatewayHost 启动；所有会话与工作区消费者共用目标连接 owner，REPL/PTY/宿主仅持有自己的租约，不读取或认领旧执行绑定。
- `gateway/session-lifecycle` 负责配置／运行时／输入准入、休眠与 kernel 恢复；`session-hosts` 保持稳定路由和每路由的原宿主订阅；`session-views` 只读投影 SDK 历史和当前流。跨 await 的请求局部值仍留在该次调用，不读取后继代次替代旧捕获。
- `gateway/instances`、`models`、`capabilities`、`remote-packages` 与各资源接线对象共享原来的唯一存储／通道／库。方法视图只是原闭包协作接线，不登记第二套 SDK 队列、历史或恢复状态。
- `src/sessions/` 按对象划分：`host` 关联单个 SDK 会话的请求与终态，`native-interaction` 分派原生命令和输入，`extension-ui` 投影同一宿主流的界面，`extension-invocation` 管理一次扩展调用的取消作用域。
- `history` 管理 SDK 历史文件及 PRK 元数据；`peer-messaging`、`ask`、`background-review`、`memory`、`learning-review`、`plugin-config`、`skill-library` 分别拥有其业务适配。`global-catalog`／`resource-catalog`、`session-settings`、`native-coding`、`target-files`／`target-resources`／`target-skills` 提供资源、设置与目标机能力接入。
- 跨对象只引用对象目录直接公开的文件；对象内部按稳定职责引用具名实现，显式上下文只持有原来的存储与注入能力。装配保留原有急切初始化、订阅顺序与清理归属，不另建 SDK 历史或执行队列。
- 会话上下文只持有 SDK `AgentSession` 和运行时销毁操作，不暴露可替换会话身份的 `AgentSessionRuntime`。
- 保留现有空文件创建接线：公开 `SessionManager.open` 在 Pi 1.4.0 的实现中初始化空文件并生成原生 sessionId；文件名只用于存储，不作为路由身份。隔离运行已验证 header.id、`getSessionId()` 与重新打开的 ID 一致，且自定义元数据持久化；声明只描述打开文件，不保证此空文件细节跨版本不变。
- 同对象的方法以 `fn(ctx, ...)` 直接协作；装配仅为当前外部调用者绑定公开方法。会话插件通过 Gateway 注入的会话绑定接口调用同一派生／消息实例，不另建上下文登记表。
- 原生 `name` 仅适配名称参数和结果，调用注入的 Gateway `renameSession`；不直接修改 SDK 名称或追加原生设置记录，不要求 idle。直接原生动作不经过输入唤醒准入；auto send 保留原来的运行时恢复与输入准入次序，两者均不增加空闲条件。
- 每个对象自身的具名类型集中定义在唯一的领域 `*-types.ts` 中，方法文件一次导入所需的对象类型；类型文件不作再导出壳。运行类保留在实现入口，实例接口在类型文件定义。
- 200 行上限按有效行计算，不计空行、注释与 import；依赖仍通过普通 import 明示，不为缩行隐藏到上下文中。
- 系统提示词主题各有自己的渲染目录：运行时主题在 `src/sessions/runtime/prompt/<topic>/`，`sessions` 在 `src/plugins/sessions/prompt/`；各自的公开 `before_agent_start` 钩子只把非空内容写入 `systemPromptOptions.sections` 的同名键（Pi 以同名 XML 标签包裹），不保留总括能力节；头部在会话建立或唤醒后的首次运行定稿，此后的变化由 Pi 的节差异以更新消息追加。
- `<skills>` 使用 Pi 筛选及转义后的目录；任务匹配时的先读要求与本次请求可用的 `skill_read` 路径紧挨目录。代码模式按 kernel 语言发回调读法，直接模式按声明发直接或按需调用读法；缺少路径只保留目录。`<skill_tools>` 只放共享库写入指引。
- `src/plugins/sessions/assemble-sessions-plugin.ts` 是进程内 Pi 扩展工厂，由 `extensionFactories` 对所有顶层、派生及远程目标会话加载，公开 `registerTool` 注册五工具并在 `turn_end` flush 所属收件箱；其他运行时钩子留在独立 runtime 工厂，不留 peer-inbox 空壳。
- `SessionsGateway` 只暴露 schemas／消息参数配置及绑定调用：`spawn`、`submit`、`destroy`、`transfer`、`accept`、`setProject`、`setSupervisor`、`list`、`send`、`identity`；Gateway 在 `create-sessions-plugin-gateway.ts` 注入，插件不 import 其他对象内部。运行时闭包提供 `enabled`、`callableTools`、`delegation`、`flushInbox`，只投影当前状态，不另存身份、控制权或队列。
- 会话工具的声明与隐藏摘要块放在 `space_status` 之后，保持既有模型输入顺序；仅按插件来源重排 SDK 公开 inventory 的展示副本，不修改注册或 exposure。插件的 sessions 节在 runtime 主题之后写入，正文不变。
- `sessions` 的 spawn 机制按可调用 `session_spawn` 开关输出；原 delegation 档位只附于无 owner 的顶层会话。子会话保留机制与身份，不输出档位或替代的派活倾向；特殊多层派活由 role／skill 配置。子身份独立于单工具 spawn 开关，即使没有 spawn 能力也保留；关闭整个会话插件组则省略整节。
- 子身份深度沿当前 `owner` 链计算（顶层为 0），父名称取当前 owner 的 label，缺失时用原生 sessionId；不另存深度、父名称或第二套会话状态。
- 终端完整用法只放在 `terminal_*` 工具的 description，经 `tool_search`／`gateway.describe` 发现；工具隐藏时只有摘要与既有 guidelines 进入 `tool_catalog`，完整 description 不进入系统提示词节，不另建 terminal 节或重复参数说明。

- 归档所属关系的级联范围必须由网关计算，不得由客户端推算。
- 归档级联必须获显式确认。
- 归档必须保留升级或转交的子会话及 `SDK` 文件。
- 取消归档不得重建缺失所有者。
- 会话记录必须仅通过 `purgeArchive` 删除。
- 同伴消息必须经接收方收件箱非阻塞投递，不得等待其执行或回答。
- 同伴消息必须按接收顺序合并；steer 在回合边界、followUp 在 SDK 整轮边界投递，可唤醒空闲或休眠接收方。
- 投递回执不得冒充已读或已处理。
- 保留的回复关联内不得回复 `no-reply`、已回答或正在回答的消息。
- 投递失败必须释放进行中的回答关联。
- 进程内回复防重不得视为持久已读回执。
- 接收方关闭、取消尚未结算或收件箱数量及字符上限耗尽时必须拒绝新同伴消息。
- 用户取消必须丢弃未处理同伴消息；session_send 的 abort 必须保留积压，任何路径不得自动重放。
- 取消丢弃同伴消息后必须保留丢弃提示。
- 保存的会话记录必须只读打开。
- 会话历史目录和新文件按进程 umask 创建，不改写已有权限；只在 purge 删除前检查会话文件路径位于 sessions 目录内，不跟踪 dev／inode 或 realpath。
- 项目归属作为 `SDK` 会话元数据保存；分配项目不改变身份、kernel、`cwd`、路由或控制范围；main 归属不写入项目元数据。
- 启动 SDK 会话时一并捕获项目名和记忆层；系统提示词的 `<project>` 节只使用这次捕获的项目名，无项目则省略该节。
