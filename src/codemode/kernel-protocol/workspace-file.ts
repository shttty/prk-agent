import { Type } from "typebox";

const path = Type.String({ minLength: 1 });
const count = Type.Integer({ minimum: 1, maximum: Number.MAX_SAFE_INTEGER });
const closed = { additionalProperties: false };
export const workspaceFileParameters = {
  read: Type.Object({ path, offset: Type.Optional(count), limit: Type.Optional(count) }, closed),
  edit: Type.Object({ path, edits: count }, closed),
  write: Type.Object({ path }, closed),
};
export type WorkspaceFileName = keyof typeof workspaceFileParameters;
export const workspaceTools = { read: "workspace_read", edit: "workspace_edit", write: "workspace_write" } as const;

export function workspaceFileName(toolName: string): WorkspaceFileName | undefined {
  for (const name of ["read", "edit", "write"] as const) if (workspaceTools[name] === toolName) return name;
  return undefined;
}
