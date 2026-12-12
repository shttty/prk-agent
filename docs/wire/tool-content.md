# Lazy tool content

规则：[模块约定](tool-content.md#约定)、[WEB-10](../contract.md)、[REQ-13](../contract.md)、[WEB-11](../contract.md)、[模块约定](native.md#约定)。
## Descriptors

```ts
type ToolContentPreview = {
  preview: string; bytes: number; lines: number;
  version: string; // SHA-256 of the full corresponding value's compact JSON
};
// Assistant content toolCall: large arguments become arguments:{}, with inputPreview.
// Large toolResult: content:[{type:"text",text:displayPreview}], with outputPreview.
type ToolContent = {
  sessionId: string; toolCallId: string;
  args?: unknown; argumentsError?: string; result?: unknown;
  inputVersion?: string; outputVersion?: string;
};
```

`toolContent.maxBytes` / `maxLines` 默认 8192 UTF-8 bytes / 40 lines。
测量覆盖 display text 与整个 compact JSON 的 bytes，包括 details、structured content、images、nested-call metadata。
Preview bounds 见 [configuration](../configuration.md#toolcontent)。

小值保留原有形状。
Deferred input 的 `arguments:{}` 配套 `inputPreview`；deferred result 的文本配套 `outputPreview`。
结果预览保留 routing、error、timestamp、duration、限定的 `details.outcome` / `interrupted` 及已有的 `details.language`。新执行只用 `python`；历史记录中的 `bun` 仍按 TypeScript 展示，缺少语言时不推断。
`inputPreview.preview`、`outputPreview.preview` 留原文末尾供复制预览，最多 20 行、2048 UTF-8 字节，且不超过配置上限。最后一个换行符保留，不另占展示行；原文字节数、行数、版本和全文读取不变。
结果 `content` 默认与预览相同。后台 cell 先去通知行；有可靠[内核附注边界](kernel.md)时，Gateway 先分出正文再按相同预算取末尾，内核失败仍取末 5 行。结构标注按可见正文起点重新计 UTF-16 偏移。
Live `tool_execution_*` 在 placeholder `args`、projected `result` / `partialResult` 旁给出 descriptors。
`message_start` / `message_end` 使用同一投影。

Malformed arguments 的 display text 来自 `argumentsError`。
该场景的 `inputVersion` 是 compact JSON `{args,argumentsError}`（字段顺序固定）的 SHA-256。

## Full-content lookup

`toolContent {sessionId,toolCallId}` → `ToolContent`。
HTTP：`GET /api/sessions/:sessionId/tool-content?toolCallId=ID`。
`toolCallId` query 参数只出现一次；`URLSearchParams` 可编码含 `/`、标点的 opaque tool ID。
Malformed/repeated query：400；missing call / unknown route：404。
完整回复仍受 wire / HTTP output cap 约束。

Running result 可以是 partial，返回版本可能随后变化。
当前原生分支的持久记录优先于 hosted execution observation，含已压缩和尚未分页加载的工具；observation 在 SDK `agent_end` 清理。
模型侧 `session_read_tool` 复用同一底层读取（只读、不唤醒休眠目标，权限同定向 `session_list`），输出按 16,000 Unicode code points 分页、单次仅在 `offset===0` 且包含结果时附带最多 8 张 / ≤ 1 MiB base64 图片。

## Renderer hydration

`nativeAction extension-ui render` 支持：

- `expandedToolCallIds:string[]`：行展开状态。
- `toolContentExpandedIds:string[]`：明确 hydrated 的工具内容。

Full-content consumers 包括 expand-lines、code copy/selection、whole-page search、diff 和 nested-call summaries。
Export、copy、rerun/tree、reply fork、clone 的原生路径见 [native](native.md)。


## 约定

- 延迟描述符必须按工具展示文本及完整紧凑 `JSON` 的配置阈值生成。
- 延迟投影不得修改 `SDK` 原始参数、结果或会话记录。
