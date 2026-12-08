import assert from "node:assert/strict";
import { test } from "node:test";
import { collectBuiltinTools } from "../../fixtures/schemas/collect-builtin-tools.mjs";

function* patternPaths(schema, path) {
  if (typeof schema !== "object" || schema === null) return;
  for (const [key, value] of Object.entries(schema)) {
    const child = `${path}.${key}`;
    if (key === "pattern") yield child;
    else yield* patternPaths(value, child);
  }
}

test("built-in tool input and output schemas do not contain a pattern key", () => {
  const tools = collectBuiltinTools();
  const found = tools.flatMap(({ name, parameters, outputSchema }) => [
    ...patternPaths(parameters, `${name}.parameters`),
    ...patternPaths(outputSchema, `${name}.outputSchema`),
  ]);
  assert.deepEqual(found, []);
});
