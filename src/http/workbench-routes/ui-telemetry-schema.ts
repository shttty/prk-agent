import { Type, type Static } from "typebox";

const strict = { additionalProperties: false };
export const toggle = Type.Object({ enabled: Type.Boolean() }, strict);
const metric = Type.Optional(Type.Number());
const flag = Type.Optional(Type.Enum([0, 1]));
const event = Type.Object({
  t: Type.Number(),
  kind: Type.Enum(["intent", "scroll", "write", "anchor", "board", "long-frame", "error", "rejection", "manual"]),
  source: Type.Optional(Type.Enum([
    "wheel", "touch", "pointer", "key", "follow", "restore", "resize", "virtual", "reveal", "mount", "unmount", "measure", "other",
  ])),
  top: metric, target: metric, height: metric, view: metric, delta: metric, duration: metric,
  anchor: metric, y: metric, board: metric, width: metric, follow: flag, generation: flag,
}, strict);
export const report = Type.Object({
  reason: Type.Enum(["manual", "error", "rejection", "jump", "long-frame"]),
  events: Type.Array(event, { minItems: 1, maxItems: 100 }),
}, strict);
export type UiReport = Static<typeof report>;
export type UiTelemetryEvent = Static<typeof event>;
export type UiTelemetryReason = UiReport["reason"];
