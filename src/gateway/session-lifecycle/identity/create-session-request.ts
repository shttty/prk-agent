import type { ProjectSelection } from "../../projects/project-types.ts";

export type CreateSessionRequest = Readonly<{ label?: string; cwd?: string } & (
  | { main: true; target?: string; project?: never }
  | { main?: false; target: string; project?: ProjectSelection }
)>;
