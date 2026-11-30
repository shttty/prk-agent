# Spec：外部 Hook 与定时任务触发会话入口

状态：2026-11-27 草案（由 `trade` 会话整理现状与需求，交 PRK 项目会话入口审定并实现）。

## 背景与目标

外部轻量定时脚本（如 `systemd --user` timer + `~/workspace/etf-radar` 盘中盯盘）适合把“交易日校验、行情拉取、溢价计算、阈值门控”留在外部低成本完成；只有确实需要结合当前上下文推理和自然语言提醒时，才触发 PRK 会话处理并由已挂载的通道（如 `pi-qq-agent-prk` 或 Web）转投给用户。

PRK 不自建 cron 调度器（保持 `GEN-1` 边界，不另造定时任务状态机），只提供干净、受控的**外部事件/定时触发注入入口**，让任意本地脚本能唤醒指定会话或当前 `root` 会话。

## 仓库现有可复用接缝（2026-11-27 代码核实）

1. **Socket / CLI 注入通路已通**
   - `src/gateway/cli/attach-command/run-attach.ts` 已提供 `attach send --session <ID> --message ... --queue followUp`。
   - `src/gateway/socket-server/dispatch/dispatch-session.ts` 的 `send` 方法转发至 `host.nativeSend(...)`。
2. **隐藏内部触发机制已存在**
   - `src/sessions/host/input/dispatch.ts:13-16` 已支持 `request.internalNotification`：调用 `sendCustomMessage({ customType: "gateway-internal-notification", content: request.message, display: false, details }, { triggerTurn: true, deliverAs: "followUp" })`。
   - 但 `internalNotification` 目前未对外部 `attach` / socket `send` 或专用触发接口开放，外部注入只能当普通用户消息发送。
3. **当前本地 IM 对话身份已有持久化真源**
   - `src/gateway/session-control/session-control.ts` 维护唯一 `rootSessionId`（[WEB-28](../contract.md)，`docs/design-notes/sessions.md` 规定 `root` 是唯一 local IM 会话身份）。
   - 不应要求外部触发脚本去读取 `pi-qq-agent-prk` 私有的 `current-session.json` 文件。
4. **QQ 桥已兼容无入站锚点的主动投递**
   - `pi-qq-agent-prk`（`src/pi_qq_agent/app.py` 与 `turns.py:149-169`）已处理 `unowned_activity`：外部触发产生的 `AssistantMessageCompleted`（`anchor = None`）会自动作为主动 C2C 消息投递给用户，工具执行进度也会正常转发。

## 需要 PRK 侧设计并补齐的最小能力

### 1. 显式 Hook / 触发入口（优先走本地 Unix socket 与 `attach`）

优先通过 Gateway Unix socket 与 `attach` CLI 提供入口（复用同用户 OS 权限隔离，避免引入未鉴权 HTTP 面和额外的跨站校验）：

- **路由目标**：支持显式 `--session ID`，以及 `--root`（由 Gateway 服务端读取当前 `rootSessionId`；若尚未设置 `root` 则显式报错拒绝，不伪造隐式默认会话）。
- **两类触发模式**：
  - `wake` / `trigger`（默认）：映射内部 `sendCustomMessage` 路径（携带结构化 `source` / `hook` 元信息与紧凑数据正文，`display: false`、`triggerTurn: true`、`deliverAs: "followUp"`），不冒充人工用户输入；支持与普通用户消息区分渲染或仅在模型侧可见。
  - `post`（可选，零 token）：只写入一条助手侧可见消息并发布到订阅端（QQ/Web），不触发模型推理（供纯确定性脚本统一复用 PRK 投递管道，而非在各个脚本里重复维护 QQ Bot 发信代码）。

### 2. 边界校验与休眠处理（需会话入口拍板）

- **入口校验（`GEN-2` / `GEN-3`）**：校验载荷长度上限、必填 `source` / `event` 标识、只允许白名单字段，未知字段直接拒绝。
- **休眠会话处理**：目标会话处于 `sleeping` 时，默认按 `--wake`（复用既有 `ensureRuntime` 唤醒并执行一轮）还是默认 `--no-wake`（只报错/拒收，避免低价值通知频繁冷启动 runtime 浪费缓存）需明确契约。
- **空打扰抑制（可选）**：若允许模型在外部数据“无异常”时输出特定静默标记跳过投递，需在 Gateway 规范与 `pi-qq-agent-prk` 之间约定统一信号（否则前置过滤继续完全由外部脚本负责）。
- **契约同步**：新增 socket method 或扩展 `send` 参数时，按 `AGENTS.md` 要求同步更新 `docs/contract.md` 与 `docs/wire/`。

## 首个外部联动验证场景

`~/workspace/etf-radar` 的 `etf-radar-watch.service`（工作日 `11:35 / 14:35 / 15:10`）：
1. 由 `etf-radar` 在外部完成交易日检查（休市直接退出，0 token）、行情/`159941` 溢价计算与电报关键词筛选；
2. 确认需要播报时，调用 PRK 新提供的 Hook 入口将数据注入当前 `root` 会话唤醒处理，经 `pi-qq-agent-prk` 吐给用户；
3. 当 PRK Gateway 不可达时，`etf-radar` 保留自带 QQ REST 直发作为降级保底。
