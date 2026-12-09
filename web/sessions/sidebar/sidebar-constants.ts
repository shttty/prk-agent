
export const BUSY_STATES = new Set(["starting", "running", "cancel_requested", "closing"]);

// Clone needs a quiet source: the Gateway refuses while a turn runs, so only offer it when there is no running turn.
export const CLONEABLE_STATES = new Set(["idle", "sleeping", "unavailable", "closed"]);

export const MAX_TREE_DEPTH = 12;

export const MAIN_GROUP = "space:main";

// Tree geometry (px). Rows lay their caret and marker columns out with these widths, and a parent hands its children the
// x of its marker's centre (the guide their elbows start from), so the two never disagree.
export const TREE_ROW_INSET = 4;
export const TREE_CARET = 14;
export const TREE_MARKER = 16;
export const TREE_ELBOW = 9;

// Desktop: the always-shown icon rail on the sidebar's left edge (also all that is left of the sidebar when folded).
export const RAIL_WIDTH = 44;
