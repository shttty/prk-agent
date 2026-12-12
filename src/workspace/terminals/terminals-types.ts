
export type TerminalControl = "model" | "mine" | "other";
export type TerminalEvent = { type: "stdout"; data: string } | { type: "closed" } | { type: "resize"; rows: number; cols: number }
  | { type: "control"; control: TerminalControl };
export type TerminalInputSource = { source: "web"; subscriber?: Listener } | { source: "model" | "system"; generation: string };
export interface TerminalSummary {
  name: string;
  generation: string;
  connectionStatus: string;
  owner?: "model";
  label?: string;
  cleanup?: "linux-pdeathsig" | "normal-close-only";
  runningCommand?: { id: string; text: string; startedAt: number };
}
export interface TerminalSnapshot extends TerminalSummary {
  control?: Exclude<TerminalControl, "mine">;
  replay: string;
  rows: number;
  cols: number;
}

export interface ModelTerminalStartup {
  owner: "model";
  label: string;
  shellCommand: readonly string[];
}

export type TerminalStartup = ModelTerminalStartup | { shells: string[] };

export type ShellIntegrationStatus = "ready" | "unavailable";

export interface WorkspaceTerminals {
  has(sessionId: string, name: string): boolean;
  open(sessionId: string, context: { cwd: string }, name: string, startup?: TerminalStartup): Promise<TerminalSnapshot>;
  list(sessionId: string): { terminals: TerminalSummary[] };
  modelShellPid(sessionId: string, name: string): number | undefined;
  integration(sessionId: string, name: string): Promise<ShellIntegrationStatus>;
  input(sessionId: string, name: string, data: string, source: TerminalInputSource): { sent: true };
  control(sessionId: string, name: string, take: boolean, listener?: Listener): { changed: true };
  resize(sessionId: string, name: string, rows: number, cols: number): { resized: true };
  close(sessionId: string, name: string, modelGeneration?: string): Promise<{ closed: true }>;
  subscribe(sessionId: string, name: string, listener: Listener): { snapshot: TerminalSnapshot; unsubscribe(): void };
  closeSession(sessionId: string): Promise<void>;
  shutdown(): Promise<void>;
}

export type Listener = (event: TerminalEvent) => void;
