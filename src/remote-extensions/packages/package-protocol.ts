import { Type } from "typebox";

const text = Type.String({ minLength: 1 });
const artifactReference = Type.Object({ name: text, version: text, sha256: text }, { additionalProperties: false });
export const packageSchema = Type.Object({
  name: text, version: text, bundle: artifactReference, node: artifactReference,
  sha256: Type.String(),
  platform: Type.Union([Type.Literal("x86_64"), Type.Literal("aarch64")]),
  extensions: Type.Array(text, { minItems: 1, uniqueItems: true }),
}, { additionalProperties: false });
