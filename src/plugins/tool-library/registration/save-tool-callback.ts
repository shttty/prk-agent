import type { ToolLibraryRegistrationContext } from "../registration-types.ts";
import type { ToolSource } from "../../../codemode/tool-library/library-types.ts";
import { structured } from "./encode-library-result.ts";

export function saveToolCallback(ctx: ToolLibraryRegistrationContext, args: ToolSource) {
  const tool = ctx.library.save(args);
  ctx.saved?.();
  return structured({ tool });
}
