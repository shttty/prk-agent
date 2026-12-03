import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { DEFAULT_SESSION_OPTIONS } from "../src/config/session/session-options.ts";
import { buildReport } from "./session-activity/build-report.mjs";

try {
  const { values } = parseArgs({ options: { home: { type: "string" }, "history-dir": { type: "string" }, help: { type: "boolean", short: "h" } } });
  const usage = "Usage: node scripts/report-session-activity.mjs --home <PRK home> [--history-dir <directory>]";
  if (values.help) {
    console.log(`${usage}\nReads main-sessions.json and the Gateway's session JSONL files. Default history directory: <PRK home>/${DEFAULT_SESSION_OPTIONS.historyDir}.`);
  } else {
    if (!values.home?.trim() || values["history-dir"]?.trim() === "") throw new Error(usage);
    const home = resolve(values.home);
    const directory = resolve(home, values["history-dir"] ?? DEFAULT_SESSION_OPTIONS.historyDir);
    console.log(JSON.stringify(await buildReport(home, directory), null, 2));
  }
} catch (error) {
  console.error(`Session activity report: ${error.message}`);
  process.exitCode = 1;
}
