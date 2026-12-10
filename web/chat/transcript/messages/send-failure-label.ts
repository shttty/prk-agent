const MAX_REASON_CHARS = 36;

const REFUSAL_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/compaction|branch summarization/i, "压缩中，结束后再发"],
  [/closing or reloading/i, "会话正在关闭或重载"],
  [/cancellation is still settling/i, "正在停止，稍后再发"],
  [/queue must be/i, "运行中需排队发送"],
  [/busy; retry when/i, "会话忙碌，稍后再发"],
  [/closed or read-only|host is closed/i, "会话已关闭或只读"],
  [/already active/i, "消息正在提交中"],
  [/already submitted/i, "消息已提交，请勿重发"],
  [/withdrawn by a send status/i, "请求已撤销，请重发"],
  [/cannot include references/i, "命令不能附带引用"],
  [/requires a requestId and text/i, "消息不能为空"],
  [/invalid queue mode/i, "排队方式无效"],
];

/** Short visible status for a failed or unknown local send bubble; keeps the full raw error in title. */
export function sendFailureLabel(error?: string): string {
  const raw = typeof error === "string" ? error.replace(/\s+/gu, " ").trim() : "";
  if (!raw || raw === "发送失败") return "发送失败";
  const matched = REFUSAL_PATTERNS.find(([pattern]) => pattern.test(raw))?.[1];
  const detail = matched ?? (raw.length > MAX_REASON_CHARS ? `${raw.slice(0, MAX_REASON_CHARS - 1)}…` : raw);
  return `发送失败 · ${detail}`;
}
