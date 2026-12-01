import type { ContextEditEntry } from "@earendil-works/pi-coding-agent";

export type ShakeOptions = { mode: "text" | "images" | "thinking"; keep: number; block: number };
export type ShakeEdit = { targetId: string; replacement: NonNullable<ContextEditEntry["replacement"]>; tokensSaved: number };
