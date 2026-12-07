import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { collectErgonomics } from "./ergonomics/collect-ergonomics.mjs";
import { scanSession } from "./scan-session.mjs";

export async function buildReport(home, directory, since) {
  const mainIds = await readMainIds(join(home, "main-sessions.json"));
  const groups = Object.fromEntries(["main", "project", "unclassified", "child"].map((name) => [name, { sessions: 0, tools: new Map() }]));
  const main = { longOperations: [], multiFileRounds: [], missingDurationCalls: 0, incompleteNestedResults: 0 };
  const seen = new Set();
  const ergonomics = collectErgonomics();
  for (const file of (await readdir(directory, { withFileTypes: true })).filter((item) => item.isFile() && item.name.endsWith(".jsonl")).map((item) => item.name).sort()) {
    const path = join(directory, file);
    const session = await scanSession(path, mainIds, since);
    if (!session) continue;
    if (seen.has(session.id)) throw new Error(`${path}: duplicate native session ID ${session.id}`);
    seen.add(session.id);
    ergonomics.merge(session.ergonomics);
    const bucket = groups[session.group];
    bucket.sessions++;
    for (const [tool, count] of session.tools) bucket.tools.set(tool, (bucket.tools.get(tool) ?? 0) + count);
    if (session.group !== "main") continue;
    for (const operation of session.longOperations) main.longOperations.push(operation);
    for (const round of session.multiFileRounds) main.multiFileRounds.push(round);
    main.missingDurationCalls += session.missingDurationCalls;
    main.incompleteNestedResults += session.incompleteNestedResults;
  }
  for (const bucket of Object.values(groups)) bucket.tools = Object.fromEntries([...bucket.tools].sort(([a], [b]) => a.localeCompare(b)));
  return {
    ...(since === undefined ? {} : { window: { since: new Date(since).toISOString() } }),
    groups, main, unreadMainSessions: [...mainIds].filter((id) => !seen.has(id)), ergonomics: ergonomics.report(),
  };
}

async function readMainIds(path) {
  let text;
  try { text = await readFile(path, "utf8"); }
  catch (error) { if (error.code === "ENOENT") return new Set(); throw error; }
  try {
    const ids = JSON.parse(text);
    if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string" || !id.trim())) throw new Error("expected an array of session IDs");
    return new Set(ids);
  } catch (error) { throw new Error(`${path}: ${error.message}`, { cause: error }); }
}
