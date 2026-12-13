import { isLibraryCallback } from "../../codemode/kernel-protocol/is-library-callback.ts";
import { workspaceFileName } from "../../codemode/kernel-protocol/workspace-file.ts";
import { META_TOOL_NAMES } from "./meta-tool-names.ts";

export function isCatalogTool({ name }: { name: string }): boolean {
  return !isLibraryCallback(name) && !workspaceFileName(name) && !Object.hasOwn(META_TOOL_NAMES, name);
}
