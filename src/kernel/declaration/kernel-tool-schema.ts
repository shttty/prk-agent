import { Type } from "typebox";
import { CELL_MODES } from "../kernel-options.ts";

export const pythonParameters = Type.Object({
  code: Type.String(),
  title: Type.Optional(Type.String()),
  reset: Type.Optional(Type.Boolean({ description: "Restart and clear variables before running code; use empty code to restart only." })),
  mode: Type.Optional(Type.Union(CELL_MODES.map((mode) => Type.Literal(mode)))),
  inputs: Type.Optional(Type.Array(Type.String())),
  outputs: Type.Optional(Type.String()),
}, { additionalProperties: false });
