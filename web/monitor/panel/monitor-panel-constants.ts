export const KERNEL_LABELS = new Map(Object.entries({ idle: "monitor.status.idle", busy: "monitor.status.busy", starting: "monitor.status.starting", not_started: "monitor.status.notStarted", unavailable: "monitor.status.unavailable", failed: "monitor.status.failed", closing: "monitor.status.closing", closed: "monitor.status.closed" } as const));

export const COLLECTOR_LABELS = new Map(Object.entries({ starting: "monitor.status.collecting", error: "monitor.status.error", stopped: "monitor.status.stopped" } as const));

export const STATUS_LETTERS: Record<string, string> = { M: "M", A: "A", D: "D", "?": "U" };

export const enc = encodeURIComponent;
