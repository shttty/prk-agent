
// Pure logic for tool-row bodies (no React), so node tests can import it directly.

/** Lines shown before a code/output block folds behind "show the rest". */
export const TOOL_FOLD_LINES = 20;

export const FILE_TOOLS = new Set(["read", "write", "edit"]);
