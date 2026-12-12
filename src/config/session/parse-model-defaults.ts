import { object } from "../../gateway/wire/is-record.ts";
import { parseModel } from "../derivation/models/parse-model.ts";
import { parseThinkingLevel } from "../derivation/models/parse-thinking-level.ts";
import type { ModelDefaults } from "./session-options.ts";

export function parseModelDefaults(value: unknown): ModelDefaults {
  if (!object(value) || Object.keys(value).some((key) => key !== "model" && key !== "thinkingLevel")) {
    throw new Error("Model defaults accept only model and thinkingLevel.");
  }
  return {
    ...(value.model === undefined ? {} : { model: parseModel(value.model, "model") }),
    ...(value.thinkingLevel === undefined ? {} : { thinkingLevel: parseThinkingLevel(value.thinkingLevel, "thinkingLevel") }),
  };
}
