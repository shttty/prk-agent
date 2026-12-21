
export const FILE_COMPONENT = "file";

export const DIFF_COMPONENT = "diff";

// One panel per shell (`params.name`); its React part (xterm and socket) stays mounted while the tab is hidden, split or moved.
export const TERMINAL_COMPONENT = "terminal";

// How the v4 document identifies terminal panels for readers of the original format.
export const TERMINAL_RENDERER = "onlyWhenVisible";

// The prompt viewer of the debug tools: one panel per session, no params.
export const PROMPT_COMPONENT = "prompt";
export const PROMPT_PANEL_ID = "prompt";
