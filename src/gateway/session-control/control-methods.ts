export interface ControlMethods {
  isStrictSuperiorSession(actor: string, target: string): boolean;
  canControlSession(actor: string, target: string): boolean;
  isMainSession(sessionId: string): boolean;
  saveMainSessions(next: ReadonlySet<string>): void;
}
