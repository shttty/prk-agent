import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { BINDING_TYPE, PROJECT_TYPE, SESSION_RETARGET_TYPE } from "../../src/sessions/history/history-protocol.ts";
import { DERIVED_DETACHED_TYPE, DERIVED_SESSION_TYPE } from "../../src/plugins/sessions/derivation-protocol.ts";
import { observeTools } from "./observe-tools.mjs";

export async function scanSession(file, mainIds, since) {
  const input = createReadStream(file, { encoding: "utf8" });
  const lines = createInterface({ input, crlfDelay: Infinity });
  let header, tools, cwd, line = 0, managed = false, project = false, child = false;
  try {
    for await (const text of lines) {
      line++;
      if (!text.trim()) continue;
      const entry = JSON.parse(text);
      if (!header) {
        if (entry?.type !== "session" || typeof entry.id !== "string" || !entry.id.trim()) throw new Error("expected a native session header");
        header = entry;
        cwd = entry.cwd;
        tools = observeTools(file, entry.id, mainIds.has(entry.id));
        continue;
      }
      if (typeof entry?.id !== "string" || (entry.parentId !== null && typeof entry.parentId !== "string")) throw new Error("invalid native entry identity");
      if (entry.type === "custom") {
        const own = entry.data?.sessionId === header.id;
        if (entry.customType === BINDING_TYPE && own) { managed = true; cwd = entry.data.cwd; }
        else if (entry.customType === PROJECT_TYPE) {
          const value = entry.data?.project;
          if (entry.data?.version !== 1 || (value !== null && typeof value?.id !== "string")) throw new Error("invalid project membership");
          project = value !== null;
        } else if (entry.customType === SESSION_RETARGET_TYPE && own) cwd = entry.data.cwd;
        else if (entry.customType === DERIVED_DETACHED_TYPE && own) child = false;
        else if (entry.customType === DERIVED_SESSION_TYPE && own) {
          const lifecycle = entry.data.lifecycle;
          if (!["temporary", "persistent", "user"].includes(lifecycle)) throw new Error("invalid derived lifecycle");
          child = lifecycle !== "user";
        }
      }
      // A fork keeps the copied prefix before its own binding; it did not execute those calls.
      const owned = !header.parentSession || managed;
      const inWindow = since === undefined || Date.parse(entry.timestamp) >= since;
      tools.note(entry, line, owned, inWindow, cwd);
    }
  } catch (error) {
    // JSON.parse errors can echo conversation text. The file and line are enough to find it locally.
    const reason = error instanceof SyntaxError ? "malformed JSONL" : error.message;
    throw new Error(`${file}:${line || 1}: ${reason}`);
  } finally { lines.close(); input.destroy(); }
  if (!header) throw new Error(`${file}:1: expected a native session header`);
  if (!managed) return undefined;
  const group = mainIds.has(header.id) ? "main" : child ? "child" : project ? "project" : "unclassified";
  return { id: header.id, group, ...tools.results() };
}
