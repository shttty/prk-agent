import { Type } from "typebox";

const text = Type.String({ minLength: 1 });
export const packageSchema = Type.Object({
  name: text, version: text, bundle: text, node: text,
  sha256: Type.String(),
  platform: Type.Union([Type.Literal("x86_64"), Type.Literal("aarch64")]),
  extensions: Type.Array(text, { minItems: 1, uniqueItems: true }),
}, { additionalProperties: false });
