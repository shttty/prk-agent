import { Value } from "typebox/value";
import { projectAuthorityEntries } from "../../src/sessions/history/format-authority-entries.ts";
import { oneBinding } from "../../src/sessions/history/binding/read-creation-binding.ts";
import { convertMetadata } from "../archive-migration/convert-metadata.mjs";
import { latestProject } from "../../src/sessions/history/metadata/read-project.ts";
import { latestSleeping } from "../../src/sessions/history/metadata/read-sleep-state.ts";
import { activeModelAndThinking } from "../../src/sessions/history/metadata/read-model-and-thinking.ts";
import { createDerivedSessionSchemas } from "../../src/plugins/sessions/create-derived-session-schemas.ts";

export function validateHistory(manager, entries, limits) {
  const projected = new Set(projectAuthorityEntries(manager, limits).map(({ id }) => id));
  const authority = entries.filter(({ id }) => projected.has(id));
  const binding = oneBinding(authority, limits);
  if (binding && binding.sessionId !== manager.getSessionId()) throw new Error("Invalid binding session identity");
  if (binding && manager.getSessionName() === undefined) throw new Error("PRK session has no SDK title");
  activeModelAndThinking(manager, limits);
  const header = manager.getHeader();
  const schemas = createDerivedSessionSchemas(limits);
  for (const entry of entries) {
    if (entry.type !== "custom") continue;
    oneBinding([entry], limits);
    convertMetadata(entry, header, limits);
    latestProject([entry], limits);
    latestSleeping([entry], limits);
    const schema = entry.customType === "gateway-derived-session" ? schemas.infoSchema
      : entry.customType === "gateway-derived-receipt" ? schemas.receiptSchema : undefined;
    if (schema && !Value.Check(schema, entry.data)) throw new Error(`Invalid ${entry.customType} metadata at ${entry.id}`);
  }
}
