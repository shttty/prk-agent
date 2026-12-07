export function formatStatusNotification<T extends { sessionId: string; event: string; reason?: string }>(payload: T): string {
  const { sessionId, event, reason } = payload;
  return `[会话状态变化 / target=${sessionId} / event=${event}${reason === "idle_without_result" ? " / no-result" : ""}]\n${JSON.stringify(payload)}`;
}
