import { CURRENT_SESSION_VERSION } from "@earendil-works/pi-coding-agent";
import { oneBinding } from "../../src/sessions/history/binding/read-creation-binding.ts";
import { projectAuthorityEntries } from "../../src/sessions/history/format-authority-entries.ts";
import { BINDING_TYPE, BINDING_VERSION } from "../../src/sessions/history/history-protocol.ts";
import { isRecord } from "../../src/sessions/history/metadata/is-history-metadata-record.ts";
import { LEGACY_BINDING_TYPE } from "../session-id-migration/metadata/legacy-types.mjs";
import { convertMetadata } from "./convert-metadata.mjs";
import { historyView } from "./history-view.mjs";
import { migrateReferences } from "./migrate-references.mjs";

export function convertHistory(file, text, limits) {
  const lines = text.split("\n");
  let index = 0;
  try {
    const rows = [];
    const bindings = [];
    for (const [i, line] of lines.entries()) {
      if (!line.trim()) continue;
      index = i;
      const entry = JSON.parse(line);
      rows.push({ i, entry });
      if (entry?.type !== "custom") continue;
      if (entry.customType === LEGACY_BINDING_TYPE || (entry.customType === BINDING_TYPE && entry.data?.version !== BINDING_VERSION)) {
        throw new Error("Unsupported binding; complete scripts/migrate-session-id.mjs and scripts/migrate-pienv.mjs first");
      }
      if (entry.customType === BINDING_TYPE) bindings.push(entry);
    }
    if (!bindings.length) return text;
    const { i: first, entry: header } = rows[0];
    index = first;
    if (header?.type !== "session" || header.version !== CURRENT_SESSION_VERSION) throw new Error("Unsupported SDK session header");
    // A native fork may carry only copied bindings. Use the same subject projection as the Gateway.
    index = rows.find(({ entry }) => entry === bindings[0]).i;
    const authority = projectAuthorityEntries(historyView(header, bindings), limits);
    if (authority.length) index = rows.find(({ entry }) => entry === authority.at(-1)).i;
    if (!oneBinding(authority, limits)) return text;

    for (const { i, entry } of rows) {
      if (i === first) continue;
      index = i;
      if (!isRecord(entry) || entry.type === "session") throw new Error("Invalid SDK history entry");
      const converted = convertMetadata(migrateReferences(entry), header, limits);
      if (converted !== entry) lines[i] = JSON.stringify(converted) + (lines[i].endsWith("\r") ? "\r" : "");
    }
    return lines.join("\n");
  } catch (error) {
    throw new Error(`${file}:${index + 1}: ${error.message}`, { cause: error });
  }
}
