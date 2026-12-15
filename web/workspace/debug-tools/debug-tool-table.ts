import type { Engine } from "../editor-dock/engine/engine-types.ts";

type DebugTool = { id: string; label: string; open: (engine: Engine) => void };

/** The debug tools menu's items, in order; a new tool is a new row. */
export const DEBUG_TOOLS = [
  { id: "prompt", label: "debugTools.item.prompt", open: (engine) => engine.openPrompt() },
] as const satisfies readonly DebugTool[];
