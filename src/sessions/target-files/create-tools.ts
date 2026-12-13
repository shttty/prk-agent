import type { ToolDefinition } from "@earendil-works/pi-coding-agent";
import { workspaceFileParameters, workspaceTools, type WorkspaceFileName } from "../../codemode/kernel-protocol/workspace-file.ts";

/** Internal nested tools carry only metadata. The cell owns the payload socket. */
export function createTargetFileTools(executor: (name: WorkspaceFileName) => ToolDefinition["execute"]): ToolDefinition[] {
  return (Object.keys(workspaceTools) as WorkspaceFileName[]).map((name) => ({
    name: workspaceTools[name],
    label: `Workspace ${name}`,
    description: `Run the owning kernel cell's ${name} callback on the target.`,
    exposure: "codemode",
    parameters: workspaceFileParameters[name],
    execute: executor(name),
  }));
}
