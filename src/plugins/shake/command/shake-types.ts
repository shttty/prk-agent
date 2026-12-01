import type { ContextEditEntry } from "@earendil-works/pi-coding-agent";
import type { SessionOptions } from "../../../config/session/session-options.ts";

export type ShakeDefaults = Pick<SessionOptions, "shakeKeepTokens" | "shakeBlockTokens">;

export type ShakeOptions = { mode: "text" | "images" | "thinking"; keep: number; block: number };
export type ShakeEdit = { targetId: string; replacement: NonNullable<ContextEditEntry["replacement"]>; tokensSaved: number };
