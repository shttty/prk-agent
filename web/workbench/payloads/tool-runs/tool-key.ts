export function toolKey(callId: string, sessionId: string | null | undefined): string {
  return `${sessionId || "session"}:${callId}`;
}
