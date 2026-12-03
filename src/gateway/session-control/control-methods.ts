export interface ControlMethods {
  canControlSession(actor: string, target: string): boolean;
  isMainSession(sessionId: string): boolean;
  saveMainSessions(next: ReadonlySet<string>): void;
}
