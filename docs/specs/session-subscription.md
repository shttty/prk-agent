# Spec：会话状态订阅、协作机制、可配置派活档位与深查

状态：2026-12-07 拍板定稿，尚未实现。承接 [entry-binding.md](entry-binding.md) 留下的「main 订阅会话状态」及 `.scratch/todo.md` 对应条目，合并统一：同伴消息方向化投递、会话状态订阅、子会话确定性回报与恢复兜底、同级会话表自动同步（Peer Roster / ARP 表）、可配置派活档位（Delegation Policies）与派活/子会话提示词补齐，以及跨会话工具调用过程与结果深查。

## 问题

- `main` 不带子会话，通过 `session_open` / `session_send` 调度独立项目会话后，只能靠轮询 `session_list` 或依赖对方自觉回报。现有自动推送只有派生父子关系的 `session_result` 与 `notifyFailure`（且 `assemble-session-collection.ts:107` 仅在 `persisted` 存在时才绑定 `onKernelFailure` / `onOperationCompletion`）。
- 派生子会话回报本身也存在三处缺口：`persistent` 子会话跨轮返工再次提交 `session_result` 会被 `record-task-result.ts:24-27` 拒绝；`notify-failure.ts:9` 对 `status === "completed"` 直接返回，子会话未调 `session_result` 就落回 `idle` 时父会话静默死挂；内存收件箱不重放，父会话休眠或 Gateway 重启期间可能漏接子会话状态变化。
- 既有同伴消息与父子通知一律默认 `"steer"`，导致子会话汇报结果、失败或内存申请时在 `turn_end` 直接插话打断正在运行的上级会话；反过来，上级对下级纠偏才需要打断。
- 兄弟子会话或同项目并行会话之间互相不知道对方存在与分工，遇到缺少上下文的问题容易各自满仓库重复翻找，而不是直接问相关同伴。
- 派活档位目前在 `src/config/session/delegation-levels.ts`、配置校验、原生操作和网页组件中硬编码为 3 档枚举（`gated`/`restrained`/`eager`），缺少纯工头档 `always`、无法自定义档位或按档位收窄可派角色（如 `smart-cascade`），且 `<sessions>` 公共派活闸门、`session_spawn` 描述与 `DEFAULT_DERIVED_INSTRUCTIONS` 仍有关键行为约束缺失。
- 收到状态变化或主动巡检时，模型无法深查另一会话的执行细节：
  - `session_list({ sessionId, limit })`（`list-sessions.ts` / `read-session-recent.ts`）最多返回 20 条，无翻页，不带 `toolCallId` / `entryId`，每条硬截断 600 字，且休眠会话读 `buildSessionContext()` 会丢失 compaction 之前的条目；
  - `session_search` / `session_expand`（`pi-lossless-context`）负责跨会话消息正文检索与展开，但跳过全部 `toolCall` 与 `toolResult`；
  - `entry_read`（`src/plugins/shake/register-entry-read.ts`）只读本会话当前分支；
  - `toolContent`（`src/gateway/session-views/history/read-tool-content.ts`）已能读取当前分支、`streamingMessage` 与运行中 `extensionUi.toolExecution`，但只暴露给客户端，未向模型工具开放，也未做面向模型的分页与图片预算限制。

## 权限与边界

- **控制权**：沿用 `canControlSession`（`src/gateway/session-control/can-control-session.ts`）：`main` 可订阅、深查任意未归档受管会话；普通会话仅可订阅、深查其当前 owner 链后代（深查另允许 `self`）。
- **退订与查询**：任意会话均可列出并取消**自己发起的**订阅，不因后续转交失去控制权而被锁死。
- **拒绝条件**：禁止订阅自身；禁止订阅不存在或已归档的会话。
- **非目标**：
  - 不另建第二套消息队列、已读回执或持久重放账本；
  - 订阅只有「订阅中 / 未订阅」两种状态，不设 `paused` / `pause` / `resume`，也不设 `once`；
  - 不做时间窗口节流，仅在状态真实变化时触发；
  - 状态订阅本身不新增 Web UI 面板/侧栏徽章或用户手工管理订阅的 HTTP/socket 接口（本规格涉及的 Web 改动仅限下方可配置派活档位的去硬编码与设置页编辑区）；
  - 不为外置插件 `pi-lossless-context` 改写索引。

## 统一方向化投递模式

同伴消息与内部自动通知的默认 `delivery` 按发送方与接收方的控制层级决定：**下级 → 上级默认 `followUp`（空闲/休眠照常立刻唤醒，忙碌时等当前整轮结束，不插话打断）；上级 → 下级及同级互发默认 `steer`；状态订阅推送通知固定 `followUp`**。

- **方向判定**：复用现有控制层级（`canControlSession`），收件人是发件人的严格上级定义为：`isStrictSuperior(to, from) = canControlSession(to, from) && !isMainSession(from)`（即非 `main` → `main`，或派生树中的后代 → 当前 owner 链祖先）。
  - **下级 → 上级**（`isStrictSuperior(to, from)` 为真）：默认 `"followUp"`；
  - **上级 → 下级 + 同级互发**（`isStrictSuperior(to, from)` 为假，含 `main` 互发、兄弟子会话、平级项目会话）：默认 `"steer"`。
- **覆盖范围与源码落点**：
  1. **状态订阅推送通知**（新模块 `src/gateway/session-subscriptions/`）：固定 `"followUp"`，`expectReply: false`。
  2. **`session_send` 默认 `delivery`**：
     - `src/sessions/peer-messaging/send-message.ts`：未显式传 `delivery` 时，按上述规则判定（`isStrictSuperior(to, from)` 为真 → `"followUp"`，否则 `"steer"`）；调用方显式传 `delivery: "steer" | "followUp" | "abort"` 时优先走显式值（`abort` 仍要求控制权）。
     - `src/plugins/sessions/tools/create-messaging-tools.ts` 与 `src/plugins/sessions/message-metadata.ts`：移除 `delivery` 参数上的固定 `default: "steer"`，改为在描述中注明方向化默认规则。
     - `src/gateway/derivation/kernel-memory/approve-kernel-memory.ts`：子会话申请调高内存走 `messaging.send(sessionId, { to: owner, expectReply: false, message })` 且未指定 `delivery`，子 → 父自动落为 `"followUp"`。
  3. **父子自动通知（`src/gateway/derivation/open-derivation.ts:44` `deliver(from, to, text)`）**：
     - 不再硬编码 `"steer"`，同步采用同一判定 `isStrictSuperior(to, from) ? "followUp" : "steer"`。
     - 核实该 `deliver` 在 `src/sessions/derivation/` 中的全部 3 处调用点：
       - `src/sessions/derivation/results/deliver-result.ts:24`（子 → 父，任务结果交付）：`followUp`；
       - `src/sessions/derivation/lifecycle/notify-failure.ts:22`（子 → 父，运行失败/取消/unknown/kernel 异常退出）：`followUp`；
       - `src/sessions/derivation/ownership/propose-transfer.ts:18`（转交发起方 → `pendingOwner`）：按同一规则判定（收件人为发件人严格上级时 `followUp`，上级 → 下级及同级互发走 `steer`）。

## 会话状态订阅（推）

### 事件口径与状态映射

只订阅会话状态的边沿变化，不为一次性可重试单轮失败单设事件。全部事件直接复用 Gateway 既有事件源，不复制 SDK 状态机：

| 事件 | 触发条件（严格边沿） | 源码事件源 | 附带字段 |
| --- | --- | --- | --- |
| `idle` | 从 `running` 或 `background` 真正落回 `idle`，且**排除** `operation.kind === "compact"`、正处于 `retryPending` 或已落入 `stopped` 的失败 | 宿主 `onSessionIdle` | `outcome`: `"completed" \| "cancelled" \| "unknown"` |
| `blocked` | `attention.blocked` 由 `false` → `true`（覆盖 `ask` 与阻塞型插件对话框） | `attach-observers.ts` (`session_attention_changed`) + `read-user-wait.ts` | `asking: boolean`, `waitSummary?: string`（上限 300 字） |
| `stopped` | `attention.stopped` 由 `false` → `true`（不可重试失败立即落入；可重试失败在 `providerRetryGraceMs` 宽限期满仍未恢复后落入） | `report-provider-failure.ts` (`attentionChanged`) | `error?: string`（直接读取 `recentOperations` 最后一条失败记录的 `error`，上限 500 字；不在 `HostContext` 另存 `stoppedReason` 影子字段） |
| `kernel_exited` | 非主动请求关闭导致的 kernel 异常退出（`state` 为 `"failed"` 或 `"unavailable"`） | `src/kernel/process/stop.ts` (`onKernelFailure`，须在 `assemble-session-collection.ts:107` 从仅 `persisted` 扩展到全部会话） | `kernelId`, `kernelState`, `reason`（上限 500 字） |
| `closed` | 会话被显式关闭（`closeSession`），非 `closed` → `closed`，且**非**归档流程触发 | `end-session.ts` / `session_closed` | — |
| `archived` | 被订阅会话归档或销毁，随最后一条通知自动退订 | `open-derivation.ts` (`destroy`) | `unsubscribed: true` |

`background` 表示无自身运行，但仍有活跃 kernel cell、模型终端命令或未归档的活跃受控后代（含 `starting`、`running`、取消中的运行、`background` 和 `closing`）。`running → background` 只更新观察状态，不发 `idle`。最后的工作如果唤醒模型，等后续 `running → idle` 时发一次，`previousState:"running"`、`outcome` 取该次操作终态。若最后的工作不唤醒模型，直接 `background → idle` 发一次，`previousState:"background"`；`outcome` 取进入后台前的操作终态，`failed` 映射为 `unknown`；由 `idle` 独立进入后台且无对应操作也报 `unknown`。两种路径同样排除压缩、重试宽限和已停止状态。

明确**不触发**推送的状态：
- `running`（开跑）、`background`（仍有托管工作）、`compacting`（压缩）、`sleeping`（空闲自动休眠）；
- `blocked: true → false`（用户作答后恢复运行，等下一终态再推）；
- `retryPending: true`（可重试失败宽限期内不推送，避免一次性瞬时错误噪声）；
- 主动 `kernelRestart` / `kernelClear` / 切换 kernel 语言 / 休眠回收 / 归档关闭引起的 kernel 退出（`stop.ts` 中存在 `request`，不走 `onKernelFailure`）。

### 去重与父子通知分工

- Gateway 在内存里为每个被订阅目标维护已观测边沿状态（`state`、`blocked`、`stopped`），仅在目标字段真实发生上表边沿跃迁时派发，不做时间节流。
- 归档流程（`open-derivation.ts:destroy`）先标记正在归档，抑制关闭 runtime 过程中的 `closed` 推送，由归档点统一发一次 `archived` 并清理订阅；同批一起被归档的订阅方不再投递。
- Gateway 重启后恢复持久订阅表时，不把已有会话的初始 `sleeping` / `idle` 状态当作状态变化补发通知。
- **与既有父子通知的分工**：派生子会话的 `session_result` 与 `notifyFailure`（投递模式按上节改为 `followUp`）以及下节「子会话空 `idle` 自动回报」由父子通道负责。若父会话同时显式订阅了自己的子会话（例如为了关注 `blocked` 或 `archived`），当 `subscriber === derived.owner` 时：对 `temporary` 未交付子会话及全部 `persistent` 子会话的 `kernel_exited` / `stopped`，订阅侧跳过以避免与 `notifyFailure` 双发；对未调用 `session_result` 的 `idle`，与下节空 `idle` 自动回报合并为一条（优先带 `resultSubmitted: false` 标识），绝不双发。

### 投递方式、载荷与末条回复摘要

- **投递渠道**：复用既有 `session-message` 收件箱，经 `ctx.methods.sessionHost(subscriber).receivePeer(peerMessage, "followUp")` 投递，`expectReply: false`。空闲或休眠订阅方按 `admitInput` 既有路径自动唤醒；忙碌订阅方在当前整轮结束后收到。
- **投递失败**：若订阅方收件箱满、正在关闭或处于不可用状态，记一条带时间戳的 Gateway 日志并放弃本次推送，不排队重放、不自动退订。
- **消息正文格式**（对齐 `[派生会话任务结果 ...]` / `[派生会话运行失败 ...]`）：

```text
[会话状态变化 / target=<sessionId> / event=<event>]
{"sessionId":"...","sessionName":"...","event":"idle","previousState":"running","state":"idle","outcome":"completed","at":"2026-12-07T07:00:00.000Z","lastReply":"...","lastReplyTruncated":false,"lastReplyEntryId":"..."}
```

- **末条回复摘要（每次通知必带）**：
  - 从目标会话当前分支（`runtime?.session.sessionManager ?? entry.manager` 的 `getBranch()`）定位最后一条 `user` 消息之后（即本轮内）最后一条包含非空 `text` 段的 `assistant` 消息，拼合其 `text` 段（不含 `thinking` 与 `toolCall` 原文）；
  - 长度上限 **800 字符**，超出以 `…` 截断并附 `lastReplyTruncated: true`，同时附 `lastReplyEntryId`（可交由 `session_expand` 展开全文）；
  - 若本轮内尚无助手文本（例如开跑即失败，或仅发出 `toolCall` 即进入 `blocked`），返回 `lastReply: null`，并附本轮最近一次工具调用 `lastToolCall: { toolCallId, toolName }`（若有），可直接传给 `session_read_tool({ sessionId, toolCallId })` 深查。

### 工具接口：`session_subscribe` 与 `session_open`

1. **`session_subscribe`**（内置 `sessions` 插件 `group:tools:package:<inline:sessions>`，参数为严格联合，不含 `pause`/`resume`/`once`）：
   - `{ action: "subscribe", sessionId, events? }`
     - `events` 可选，为 `("idle" | "blocked" | "stopped" | "kernel_exited" | "closed" | "archived")[]` 非空去重子集；省略表示全部 6 类。
     - 同一 `(subscriber, target)` 重复调用为幂等更新（覆盖 `events`），不产生重复记录。
     - 返回 `{ subscribed: true, target, sessionName, events, currentState, attention }`。
   - `{ action: "unsubscribe", sessionId }`
     - 返回 `{ unsubscribed: true, target, existed: boolean }`。
   - `{ action: "list" }`
     - 返回 `{ subscriptions: Array<{ target, sessionName, events, state, attention, createdAt }> }`。

2. **`session_open` 增加可选 `subscribe?: boolean`**：
   - 默认 `false`。仅 `main` 会话可传 `subscribe: true`；非 `main` 会话传 `subscribe: true` 时在创建任何会话之前明确拒绝。
   - 当 `subscribe === true` 时，`src/gateway/derivation/open-session.ts` 在 `createManagedSession` 成功后、调用 `messaging.send` 投递开场交接消息**之前**先建立并落盘 `(subscriber: actor, target: sessionId)` 的默认全事件订阅，消除对方极快失败或完成漏通知的竞态窗口；若开场消息投递失败，回滚撤销该新建订阅后再抛出含 `sessionId` 的错误。
   - 返回 `{ sessionId, sessionName, ...(subscribe ? { subscribed: true } : {}) }`。

### 持久化与生命周期清理

- 落盘位置：`<PRK home>/session-subscriptions.json`（与 `main-sessions.json`、`entry-bindings.json` 同目录，沿用写临时文件 + `renameSync` 原子替换）。
- 落盘结构：JSON 数组，每项 `{ subscriber, target, events, createdAt }`，唯一键 `(subscriber, target)`。
- **启动加载**（`src/gateway/host/start-host.ts`，在历史加载与 `openSessionControl` 之后）：校验格式；若任一端会话已不存在、已归档或已丧失 `canControlSession` 控制权，自动剔除过期项、回写文件并记日志，不因单条过期记录阻断 Gateway 启动。
- **用户直聊自动静默退订**：
  - 准确钩子点：`src/gateway/native-interactions/dispatch/send-input.ts` 的 `nativeSend(ctx, sessionId, request)`（Web 界面、IM 入口与 CLI `attach send` 经 socket `send` 进入的唯一用户输入通道）。
  - 仅在 `nativeSend` 返回结果判定为真实用户输入被接纳（`result.accepted === true && typeof result.operationId === "string"`，与 `track-send.ts` 的 `outcome` 一致）时，自动删除所有 `target === sessionId` 的订阅并原子落盘；**静默摘除，不向订阅方发送退订通知**（避免白唤醒订阅方）。
  - 以下入口**不**触发退订：
    - 斜线命令（返回无 `accepted` 字段的 `handled`）或被拒绝的发送（`refused`）；
    - 外部 Hook 触发（socket `trigger` → `src/gateway/socket-server/dispatch/trigger-hook.ts`，绕过 `nativeSend` 并标记 `internalNotification`）；
    - 同伴消息与内部通知（走 `receivePeer`）；
    - 用户在 Web/IM 回答 `ask` 或插件对话框（走 `nativeAction` / 对话框回执，不经 `nativeSend`，答完继续运行后订阅仍生效）。
- **归档 / 销毁**（`src/gateway/derivation/open-derivation.ts:destroy`，紧邻 `unbindSessionEntries`）：
  - 先向仍在活跃中的订阅方推送 `archived`；
  - 删除所有 `target === sessionId` 或 `subscriber === sessionId` 的订阅并原子落盘。
- **转交接受**（`accept` 换 owner）：复核该目标相关订阅，删除不再满足 `canControlSession` 的记录并落盘。
- **取消归档**（`unarchive`）：不自动恢复已清理的订阅。

## 子会话确定性回报与恢复兜底

与状态订阅共享同一套通知信封、末条回复摘要与去重逻辑，解决子会话返工提交、漏交卷死挂和父会话重启/休眠漏接三类问题。

### 1. 放开 `persistent` 子会话多次调用 `session_result`

- **`temporary` 子会话**：保持既有规则——只允许提交一次不同结果，交付写 receipt 后自动停止并归档；重复提交完全相同内容仍按幂等返回原 `resultId`。
- **`persistent` 子会话**（`src/sessions/derivation/results/record-task-result.ts`、`deliver-result.ts`）：
  - 允许跨多轮返工或多阶段任务多次调用 `session_result`；
  - 幂等边界收窄为「与**最近一次**已提交的 `state.result` 内容完全相同」（剥离旧 `patch.path` 后比对 `summary`、`artifacts`、`output`）：完全相同时仍幂等返回原 `resultId`（并确保已交付），不再拒绝新内容覆盖；
  - 内容变化时：生成新的 `resultId = randomUUID()` 与新的 `finishedAt = Date.now()`；若 `state.isolated === true`，调用 `prepareResult(actor, state)` 基于当前工作区重新生成最新 `.patch`（文件名按 `${sessionId}-${resultId}.patch` 落盘，不覆盖旧 receipt 指向的历史 patch；若当次工作区无改动则 `patch` 省略，也不把旧 patch 路径带入新 `artifacts`）；
  - 更新 `state.phase = "submitted"` 和 `state.result` 并持久化，再经 `deliverResult` 向父会话追加新的原生 `receipt`（`deliver-result.ts:17-19` 已按 `entry.data.result.id === state.result.id` 去重）、置回 `phase = "delivered"`，并通过 `open-derivation.ts` 的 `deliver` 以 `followUp` 投递给父会话。
- **连带修正 `notify-failure.ts:12`**：原 `if (!child?.owner || child.result || ...) return;` 会导致 `persistent` 子会话首轮交卷后 `child.result` 非空，从而静默吞掉后续返工轮次的运行失败与 `kernel_exited` 通知。改为仅在 `child.lifecycle === "temporary" && child.phase === "delivered"` 时跳过，保留 `persistent` 子会话后续轮次的失败通知。

### 2. 子会话「空 `idle`」自动回报父会话（单轮确定性判定）

- **问题根因**：`src/sessions/derivation/lifecycle/notify-failure.ts:9` 对 `completion.status === "completed"` 直接返回；若子会话跑完一整轮却未调 `session_result` 就落回 `idle`，父会话既收不到结果也收不到失败，只能死挂。
- **单轮布尔判定（不建跨轮计数器）**：
  - 在 `src/sessions/host/operations/operation-types.ts` 的 `Operation` 与 `OperationCompletion` 新增单轮布尔字段 `resultSubmitted?: boolean`（类似既有的 `pythonStarted: boolean`），不维护跨轮 `+1/-1` 计数，避免崩溃或重复调用漂移；
  - **置位点**：必须在 Gateway 侧 `derivation.submit`（`record-task-result.ts`）成功路径回调当前会话 host 置位 `active.resultSubmitted = true`——不能只靠 `observe-sdk-events.ts` 检查 `tool_execution_end` 的 `toolName === "session_result"`，因为 code 模式下 `gateway.session_result` 运行在 `kernel_code` 内部，SDK 只看到 `toolName === "kernel_code"`。
- **触发条件**（在 `onOperationCompletion(completion, interruption)` 中判定）：
  - 目标为仍有 `owner` 的受控派生子会话（未升级为 `user`、非 `temporary` 已交付归档）；
  - `completion.status === "completed"` 且 `completion.kind !== "compact"`；
  - 非父会话主动打断（`child.owner !== interruption?.initiatorSessionId`）；
  - `completion.resultSubmitted !== true`。
- **投递与去重**：
  - 自动向 `child.owner` 投递一条 `followUp`（`expectReply: false`）收件箱消息，复用状态订阅的通知信封格式与本轮「末条回复摘要 + `lastReplyEntryId` / `lastToolCall`」提取规则，载荷显式携带 `event: "idle"`、`outcome: "completed"`、`resultSubmitted: false`、`reason: "idle_without_result"`（头行 `[会话状态变化 / target=<sessionId> / event=idle / no-result]`），明确提示父会话该子会话已停在 `idle` 但本轮未提交 `session_result`；
  - 若父会话同时显式订阅了该子会话的 `idle` 事件，合并为这一条发送，绝不双发。

### 3. 父会话恢复时兜底扫描名下子会话

补齐「内存收件箱不重放，Gateway 重启或父会话休眠期间可能错过子会话状态变化」的缺口。

- **触发时机**：仅当父会话自身从休眠或 Gateway 重启后恢复重建 runtime 接手工作时触发，准确钩子点为：
  - `src/gateway/session-lifecycle/recovery/wake-runtime.ts`（`wake()` 写入唤醒 `gateway-internal-notification` 之后、`publish("session_awake")` 之前）；
  - `src/gateway/session-lifecycle/recovery/recover-session.ts`（`recoverSession()` 重建 runtime 成功后、返回之前，覆盖 Gateway 异常重启后未记休眠的会话恢复）。
  - Gateway 启动时不主动批量唤醒任何休眠父会话。
- **扫描与判定（零额外持久化状态，纯原生历史 + 当前快照）**：
  - 扫描全部未归档且 `derived.owner === parentSessionId` 的直属子会话；
  - 满足以下任一条件即归入待处理清单：
    1. **异常 / 挂起态**：当前 `attention.stopped === true`、`attention.blocked === true`、`kernel?.state` 为 `"failed" | "unavailable"`，或会话处于 `unavailable` / `closed`（含重启中断未恢复）；
    2. **空 `idle` 未交卷**：当前为 `idle` 或 `sleeping`（仍在 `background` 不算未交卷终态），且满足：从未提交过 `result`（`!derived.result`）但分支内已存在助手输出或已执行过轮次；或曾提交过 `result`（如 `persistent` 返工），但目标分支中最后一条非空 `assistant` 消息的条目位置晚于最近一次带 `result` 的 `gateway-derived-session` 条目（即上次交卷后又跑出了新回复却未再提交 `session_result`）。
  - 正在 `running` 或已交付且之后无新助手输出的安静子会话不列入。
- **注入方式（严禁写入系统提示词）**：
  - 名下无待处理子会话时静默跳过，不注入任何消息；
  - 存在待处理子会话时，汇总为**一条**简洁状态清单（每项含 `sessionId`、`sessionName`、`state`、判定原因如 `idle_without_result`/`blocked`/`stopped`/`kernel_exited`/`unavailable`、是否有最新 `result` 及简短摘要），通过 `runtime.session.sendCustomMessage({ customType: "gateway-internal-notification", display: false, content }, { triggerTurn: false })` 紧随唤醒通知写入对话上下文，不触发额外空轮，严禁拼入系统提示词（保护 prompt 缓存前缀稳定）。

## 工具调用过程与结果深查（拉）

与状态订阅组成「推 + 拉」闭环，全部只读、不唤醒休眠会话，权限与定向 `session_list` 一致（`self`、`main` 或 owner 链祖先）。

### 1. 增强 `session_list`（索引与定位）

- **精简列表** `session_list({})`：若当前调用方已订阅该行会话，附 `subscribed: true`。
- **定向查看** `session_list({ sessionId, limit?, beforeEntryId? })`：
  - 数据源改为当前权威分支 `getBranch()` + 运行中 `streamingMessage`（醒着取 `runtime.session.sessionManager.getBranch()`，休眠取 `entry.manager.getBranch()`），不再因 `buildSessionContext()` 在 compaction 后截断历史，且天然带原生 `entry.id`。
  - 会话头补充：`attention`（`blocked` / `asking` / `stopped` / `retryPending` / `background`）、`kernel?: { state, kernelId? }`、`subscribed?: true`。
  - `recent` 每项扩展字段：
    - `entryId?: string`（持久条目 ID；streaming 中省略）
    - `toolCallId?: string`（`toolCall` 与 `toolResult` 必带）
    - `truncated?: true`（文本超过 600 字被截断时标出）
    - `status?: "running"`（当该 `toolCall` 尚未出现对应 `toolResult` 且处于执行中时标出）
  - 翻页：`limit` 默认 `6`、上限放宽至 `50`；新增可选 `beforeEntryId`（以条目 ID 为锚点向前取更早记录），还有更早条目时返回 `nextBeforeEntryId`。

### 2. 新增 `session_read_tool`（按需展开单次工具调用与结果）

注册在内置 `sessions` 插件，专职展开受控会话某次工具调用的参数、结果与运行中输出。底层复用从 `src/gateway/session-views/history/read-tool-content.ts` 抽出的共享读取函数（优先当前原生分支持久记录 + `streamingMessage`，尚未落盘的运行中结果回退读取 `runtime.extensionUi.toolExecution(toolCallId)`），不建第二套解析逻辑。

- **输入**：`{ sessionId, toolCallId, part?: "both" | "args" | "result", offset?: integer >= 0 }`（`part` 默认 `"both"`，`offset` 默认 `0`）。
- **文本组装**：
  - `args` 段：格式化 JSON；存在 `argumentsError` 时先标 `[argumentsError]` 原文再附 `args`；
  - `result` 段：拼接 `toolResult.content` 中的 `text` 段（不把 base64 图片灌入文本）；若 `text` 为空或为错误态且存在结构化 `details`（如 `outcome` / `interrupted` / 错误信息），附精简 JSON；运行中尚未落盘的结果标 `status: "running"` 并读取当前 `partialResult`；
  - `both`：以明确分节头（`=== arguments ===` / `=== result ===`）拼合后整体分页，常规短工具调用一次取全。
- **分页与图片预算（与 `entry_read` 一致）**：
  - **文本分页**：每页 **16,000 Unicode code points**，未读完返回 `nextOffset`，继续调用时传相同定位参数与 `offset: nextOffset`；
  - **图片预算**：仅在 `offset === 0` 且 `part` 含 `result` 时随 `images` 返回，单次最多 **8 张**且 base64 总计 **≤ 1 MiB**（留足 2 MiB kernel callback 窗口），超出计 `imagesOmitted`。
- **输出**（`structuredContent` + 可读 `content`）：

```ts
{
  sessionId: string;
  toolCallId: string;
  toolName?: string;
  status: "running" | "completed" | "error";
  isError?: boolean;
  hasArgumentsError?: true;
  part: "both" | "args" | "result";
  text: string;
  nextOffset?: number;
  totalChars: number;
  argsBytes?: number;
  resultBytes?: number;
  images?: Array<{ type: "image"; mimeType: string; data: string }>;
  imagesOmitted?: number;
}
```

### 3. 截断长回复正文与 `pi-lossless-context` 联动

- 状态通知的 `lastReplyEntryId` 与 `session_list` 的 `recent[].entryId` 继续保留原生条目 ID，被截断的非工具长回复正文直接交由外置插件 `pi-lossless-context` 的 `session_expand` 读取，不在 PRK 内置工具里重复实现按 `entryId` 读长回复正文。
- **联动注意**：`pi-lossless-context` 当前的 `expand` 直接查 SQLite 且未在 miss 时触发 `sync()`，刚收到 `idle` 通知立刻按 `lastReplyEntryId` 查极新消息时可能撞到极短索引窗口；后续顺手给 `pi-lossless-context` 的 `expand` 补一次 miss-then-sync 即可消除。

## 同级会话表自动同步（Peer Roster / ARP 表）

让并行的兄弟子会话或同项目会话天然知道身边有哪些同级同伴可问、可协作，不必反复调 `session_list` 轮询，同时严格保护 prompt 缓存前缀。

### 覆盖范围

- **派生子会话**（`derived?.owner` 非空）：同一 `owner` 下所有未归档的兄弟子会话（不含自身）。
- **顶层项目会话**（非派生、无 `owner` 且有 `projectId`）：同一 `projectId` 下所有未归档的顶层会话（不含自身）。
- **`main` 会话与未归类顶层会话**（无 `owner` 且无 `projectId`）：不下发同级表。

### 触发机制与缓存保护（不单独唤醒，不改系统提示词）

- **绝不主动唤醒**：同级成员增减或改名时，绝不主动唤醒空闲或休眠中的同级会话。
- **全入口覆盖 + 缓存安全落盘**：
  - Pi SDK 1.4.0 的 `before_agent_start` 不覆盖 `steer` 与 `followUp`；因此不能依赖 `before_agent_start` 插入 custom message，也不能修改系统提示词或回头改写历史消息。
  - 在 `sessions` 插件的 `context` 钩子中处理，并以原生 custom entry（`customType: "gateway-peer-roster"`，经 `pi.appendEntry` 写入会话 JSONL 分支，不参与投影与摘要）保存已下发快照 `{ anchorTimestamp, fingerprint, text }`：
    1. **触发点**：仅当 `messages` 末尾为新进入的 `user` 消息（即其后尚无 `assistant` 消息，天然覆盖普通用户输入、`steer`、`followUp` 与 `session_open` 开场交接，同时数学上排除工具循环中间轮次，绝不回头改动已有回复跟随的旧消息），且该 `lastUser.timestamp` 尚未作为锚点记录过时，计算当前同级表并与本分支最近一次 `gateway-peer-roster` 的 `fingerprint` 比对（若最近一次记录在最新 compaction 之前，则视作本上下文窗口尚未下发过）。
    2. **变化判定**：`fingerprint` 仅由当前同级成员按 `sessionId` 排序后的 `(sessionId, label)` 列表决定——只在**成员集合增减**（新建、归档、销毁、转交、改项目）或**名称变化**时触发；忽略 `running`、`background`、`idle`、`sleeping` 等状态变化，避免反复重发。初始即无同级成员时不下发；从非空变为空时下发一次空表提示，避免模型继续向已消失的同级发消息。
    3. **固化与重放**：判定有变化时，一次性渲染最新完整同级表文本，写入 `pi.appendEntry("gateway-peer-roster", { anchorTimestamp: lastUser.timestamp, fingerprint, text })`；每次 `context` 投影只对**最近一次 compaction 之后**仍留在当前上下文里的已落盘记录，按 `anchorTimestamp` **原样**拼入对应 `user` 消息末尾。历史消息字节级稳定，新变化只落在新一轮 `user` 消息尾部，保护 prompt 缓存。
- **下发内容**：每次变化直接给出**最新完整同级表**（每项含 `sessionId`、名称 `label`、当前简要状态 `state` 及派生 `role`，无需模型自行做 diff 计算）；无变化则不附带。

## 可配置派活档位（Delegation Policies）与提示词补齐

### 1. 可配置派活档位表（取代硬编码 3 档枚举）

参照 `derivation.roles`（`src/config/derivation/`）的现有基线合并、校验与热更新模式，在 `DerivationConfig` 下新增 `delegationPolicies` 表，取代硬编码的 `["gated", "restrained", "eager"]` 枚举。

- **数据结构**（`src/config/derivation/derivation-types.ts`、`src/config/session/delegation-levels.ts`）：
  ```ts
  export type DelegationLevel = string; // 非空档位 ID，合法性由当前合并后的 delegationPolicies 校验

  export type DelegationPolicy = {
    readonly description?: string; // 面向 UI 下拉与悬停对比的一行简短说明
    readonly prompt: string;       // 静态注入 <sessions> 的该档位派活策略文案（非空字符串）
    /** 可选：约束使用本档位的会话可派出的角色名单；省略表示不额外限制，空数组表示不可派任何角色。 */
    readonly spawns?: readonly string[];
  };
  ```
  - `DerivationConfig` 新增 `delegationPolicies?: Readonly<Record<string, DelegationPolicy>>`（对应 `config.toml` 的 `[derivation.delegationPolicies.<id>]`）；
  - `DerivationSettings.defaults` 新增 `delegationPolicies: DEFAULT_DELEGATION_POLICIES`（供前端保护内置 4 档不可删除/重命名，并支持恢复出厂文案）。

- **出厂内置 4 档**（`DEFAULT_DELEGATION_POLICIES`，默认 `session.delegation = "eager"`；允许用户在 `config.toml` 或设置页逐字段覆写，省略则回退到出厂基线；全部静态渲染进 `<sessions>`，绝不新增动态 `<system-reminder>` 消息钩子以保护 prompt 缓存）：
  - `gated`：仅在用户、适用的 `AGENTS.md` 或 skill 明确要求时派子会话，其余自己做。
  - `restrained`：先自己内联摸底；仅当有 2+ 独立切片（每片都不止几步）或读量会撑爆上下文时派发，单片活自己做。
  - `eager`（默认）：先定范围、顶层拆解与跨切片契约（绝不外包顶层规划），随后将像样的活派给子会话（**去掉「只有一片活」豁免**，单片重活也派）；自己仅保留 3 条豁免：① 约 30 行内单文件小改、② 不改代码的直接问答、③ 用户明确要求亲自跑的命令；遇到不熟代码派调研子会话去摸。
  - `always`（纯工头档）：主/父会话只做定方案、拆活、审 diff 与集成，**连小活也一律派出去**（大活派 `task`、机械小改派 `small`、不熟代码派调研）；仅保留纯对话问答或用户明确点名亲自执行的命令。

- **自定义档位、校验与角色 `spawns` 交集语义**：
  - 允许在 `config.toml` 与 Web「设置 → 子会话」中增删改自定义派活档位（如新增 `smart-cascade` 并配 `spawns = ["smart-cascade-leader", "smart-cascade-advisor"]`）。
  - **边界一次校验**（`parse-config.ts`、`parse-change.ts`、`roles/parse-role.ts`、`group-options.ts`）：
    1. 档位 ID 非空且禁止未知字段；自定义档位 `prompt` 必须为非空字符串（内置 4 档覆写时若省略 `prompt` 沿用出厂值，若显式提供须非空），`description` 若存在须为字符串，`spawns` 若存在须为字符串数组；
    2. 每个 `delegationPolicies.<id>.spawns` 中的角色名必须存在于合并后的 `derivation.roles` 中；删除仍在被任意角色或派活档位 `spawns` 引用的角色时确定性拒绝（`400 INVALID_REQUEST`）；
    3. `session.delegation`、`POST /api/derivation` 的 `delegation` 及 `derivation.roles.<role>.delegation` 必须存在于合并后的 `delegationPolicies` 中；删除仍被 `session.delegation` 或任一角色引用的自定义档位时同样拒绝；
    4. **历史会话兼容**：`src/sessions/history/read-native-session-state.ts:35` 只校验历史条目中的 `delegation` 为非空字符串；若历史会话曾保存的自定义档位后来被删除，唤醒与渲染 `<sessions>` 时回退至当前全局 `session.delegation` 并记一条日志，不阻断恢复。
  - **与角色 `spawns` 的交集语义**（`src/gateway/derivation/read-spawnable-roles.ts`，`session_spawn` 校验与 `<sessions>` 角色清单的唯一真源）：
    - `roleSpawns = callerRole ? roles[callerRole]?.spawns : undefined`；
    - `policySpawns = activeDelegation ? delegationPolicies[activeDelegation]?.spawns : undefined`；
    - 两者同时存在时取**交集**；仅一方存在时取该方；均省略时允许全部已配置角色。若结果为空，`<sessions>` 不注入派活策略句且 `session_spawn` 确定性拒绝并说明受限原因。

- **接口、快照与前后端去硬编码**：
  - `GET/POST /api/derivation`（`read-derivation-settings.ts`、`save-derivation-settings.ts`）：返回并整份替换含 `delegationPolicies` 的 `derivation` 与全局 `delegation`，`defaults` 同步返回 `DEFAULT_DELEGATION_POLICIES`；POST 热更新运行配置，并广播集合事件（如 `derivation_settings_changed`）让已打开网页即时刷新档位表。
  - `WorkbenchSnapshot`（`src/gateway/session-views/snapshots/format-workbench.ts`）：新增 `delegationPolicies`（`Record<string, { description?: string; prompt: string; spawns?: readonly string[] }>`），会话详情区直接消费，不额外发请求。
  - `nativeAction("delegation", { level })`（`src/sessions/native-interaction/settings/set-delegation.ts`）：改为校验 `level` 存在于当前 `derivationConfig.delegationPolicies`，不再校验静态 3 档枚举。
  - 前端去硬编码：
    - 移除 `web/sessions/delegation/delegation-constants.ts` 中写死的 3 档枚举与静态文案表（保留统一中文标题 `委派档位` 与 `DELEGATION_UNSET`）；
    - `web/sessions/details/DelegationSetting.tsx`、`web/sessions/delegation/DelegationHint.tsx`、`web/settings/subsessions/DerivationDefaultsSection.tsx`、`web/settings/subsessions/DerivationRoleEditor.tsx` 全部改从 Gateway 下发的 `delegationPolicies` 渲染下拉选项、单行说明与悬停/触按全档对比；
    - Web「设置 → 子会话」新增「委派档位」编辑区（对齐 `DerivationRolesSection` / `DerivationRoleEditor` 交互，支持增删改自定义档位、`description` / `prompt` / `spawns` 角色多选，内置 4 档可编辑覆写与重置默认、不可删除）。

### 2. 派活公共闸门、`session_spawn` 描述与子会话默认提示词补齐

- **`<sessions>` 公共段**（`src/plugins/sessions/prompt/render.ts`、`render-policy.ts`，整段保持精炼，与前面「快问快答」合并梳理不重复）：
  - `callable.includes("session_spawn")` 块补充公共派活闸门：
    1. 先划清切片与共享契约，绝不外包顶层规划；
    2. 独立切片一次打包进 `session_spawn` 并发派发，只对真依赖排先后；
    3. 绝不轮询进度、不重复干子会话的活、不碰子会话正在修改的文件；
    4. **刻意不加**「产物未验证」催重跑句，避免父会话重复跑子会话已带退出码验过的测试造成主会话阻塞。
  - 档位策略句由 `render-policy.ts` 从当前 `delegationPolicies[level].prompt` 静态查表输出（`Delegation policy: <level>. <prompt>`），不按轮变化。
  - `callable.includes("session_subscribe")` / `session_read_tool`：追加一句机制说明（用 `session_subscribe` 接收受控会话状态推送而非轮询；用 `session_read_tool` 展开工具调用参数与结果），参数细节留在工具 description。
  - `callable.includes("session_send")`：追加三条精简的「快问快答」协作原则（面向所有具备同伴通信能力的父会话、兄弟子会话与同项目会话，不再受限于 `callable.includes("session_spawn")`）：
    1. 缺少背景且影响决策时，先用 `session_send` 向负责对应内容的兄弟会话或父会话询问，不要先调工具满仓库死磕；
    2. 收到同伴询问时，只基于已知内容直接回复，不知道就诚实说不知道，不要为了回答同伴问题去自行调研翻找；
    3. 提问方在询问后若仍无足够信息，再自行调查解决。
- **`session_spawn` 工具描述与参数说明**（`src/plugins/sessions/tool-metadata.ts`、`src/plugins/sessions/create-derived-session-schemas.ts`）：
  - 补齐 3 句：
    1. 子会话从空白上下文起步、看不到当前对话；
    2. `tasks[].task` 不重复抄 `context` 里的内容；
    3. 选最对口的 role、同一片活优先让同一个子会话连查带改，并行任务写互不重叠的文件，共享改动留给父会话集成。
- **子会话默认提示词**（`src/config/derivation/derivation-types.ts` 的 `DEFAULT_DERIVED_INSTRUCTIONS`）：
  - 在现有「不报进度、能靠仓库与工具查到的自己解决」基础上补齐 2 句：
    1. 未通过 `session_result` 交卷前继续调工具推进，绝不停在口头计划或承诺上；真卡死时用 `session_result` 写清试过什么和确切阻塞点；
    2. 交卷结果写给父会话看，只给最少但有用的结论与证据，不贴废话和工具流水账。

## 插件装配与系统提示词缓存边界

- `session_subscribe` 与 `session_read_tool` 归属 `src/plugins/sessions/`（`group:tools:package:<inline:sessions>`），与 `session_list` / `session_manage` 走同一插件组开关和全局懒加载策略，direct 模式与 code 模式 `gateway.*` 自动一致。
- 工具描述与系统提示词保持静态，不把当前订阅列表、动态计数或同级会话表塞入提示词（保护 prompt 缓存前缀稳定）。

## 需要同步的文档与检查项

实现落地时须在同一提交内同步：

- `docs/contract.md`：
  - 更新 `WEB-25`（`delegation` 原生操作按当前已配置的 `delegationPolicies` 校验，不再写死 3 档枚举）；
  - 更新 `WEB-41`、`WEB-42`（派生配置与 GET/POST `/api/derivation` 包含 `delegationPolicies` 与内置 4 档 `defaults`，角色与档位 `spawns` 引用完整性校验，`WorkbenchSnapshot` 下发 `delegationPolicies`）；
  - 更新 `REQ-22`（发布工具清单加入 `session_subscribe` / `session_read_tool`）；
  - 更新 `REQ-23` / `REQ-25`（补明同伴消息与父子通知的方向化默认 `delivery`：下级 → 严格上级 `followUp`，上级 → 下级及同级互发 `steer`，状态订阅通知固定 `followUp`；明确 `persistent` 子会话允许多次提交 `session_result` 生成新 `resultId` 并逐次写原生 receipt + `followUp` 投递，仅与最近一次完全相同按幂等返回，`temporary` 保持单次提交交付后归档）；
  - 更新 `REQ-28`（`session_open` 支持 `main` 专属 `subscribe: true`，先订后投）；
  - 更新 `REQ-37`（`persistent` 隔离子会话返工每次重新生成最新 `.patch` 并按 `resultId` 区分文件，空改动不附旧 patch）；
  - 更新 `REQ-40`、`REQ-41`（定向 `session_list` 读当前分支与翻页字段）；
  - 更新 `REQ-42`（派活可派角色表取角色 `spawns` 与当前派活档位 `spawns` 的交集）；
  - 更新 `ORD-22`（`persistent` 子会话多次交付时 `finishedAt` 更新为最新交付的 epoch 毫秒，归档仍不改写交付时间）；
  - 新增 `REQ-*`：状态订阅持久化、边沿触发、用户直聊静默退订、`followUp` 收件箱投递、子会话单轮空 `idle` 自动回报与去重、父会话恢复时兜底扫描名下子会话（走内部消息注入、禁入系统提示词）、同级会话表按成员增减/改名在入场 `user` 消息增量落盘附带（不主动唤醒、不改旧消息或系统提示词），以及 `session_read_tool` 权限与有界分页契约；
- `docs/wire/sessions.md`：`## Session tools and inbox delivery`、`## Main space` 与 `## 约定`（补 `session_subscribe`、`session_read_tool`、`session_list` 扩展字段、`session_open.subscribe`、方向化默认 `delivery`、`persistent` 多次 `session_result`、空 `idle` 回报、恢复兜底、同级会话表 `gateway-peer-roster` 落盘与附带规则、可配置 `delegationPolicies`、以及状态变化信封格式）；
- `docs/wire/native.md`：`### Session tools and control` 及 `delegation` 原生动作与 `/api/derivation` 表（同步 4 档基线 + 自定义档位表、`spawns` 交集、定向查看、工具深查与默认投递方向说明）；
- `docs/wire/http.md` 与 `docs/wire/session-snapshots.md`：同步 `/api/derivation` 与 `WorkbenchSnapshot.delegationPolicies`（含热更新集合事件）；
- `docs/wire/tool-content.md`：说明模型侧 `session_read_tool` 复用同一底层读取但施加有界分页与图片预算；
- `docs/configuration/session.md`：补 `[derivation.delegationPolicies.<id>]` 配置项与内置 4 档说明；
- `docs/design-notes/sessions.md`：在「会话通信」下补充方向化投递、状态订阅、子会话确定性回报与恢复兜底、同级会话表与快问快答协作纪律、可配置派活档位以及深查定位；
- 工具冷目录：用 `PRK_UPDATE_COLD_CATALOG=1` 运行 `kernel-stubs.test.mjs` 更新冷目录；
- `.scratch/todo.md`：实现合并后归档「会话间状态订阅」条目。
