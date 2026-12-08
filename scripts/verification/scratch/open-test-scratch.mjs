import { lstatSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { linuxProcessStart } from "./linux-process-start.mjs";
import { scratchProcess } from "./scratch-process.mjs";

const ownedName = /^prk-v-([0-9]+)-([0-9]+)-[A-Za-z0-9]{6}$/;

export function openTestScratch() {
  const parent = realpathSync(tmpdir());
  const start = linuxProcessStart(process.pid);
  if (!start) throw new Error("Test scratch cleanup requires Linux /proc");
  for (const entry of readdirSync(parent, { withFileTypes: true })) {
    const owner = ownedName.exec(entry.name);
    if (!entry.isDirectory() || !owner) continue;
    const path = join(parent, entry.name);
    if (linuxProcessStart(owner[1]) === owner[2]) continue;
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat?.isDirectory() || stat.uid !== process.getuid()) continue;
    removeIfIdle(path, "Reclaimed");
  }
  // The atomic mkdir also publishes the PID and its start time, even if we die immediately.
  const path = mkdtempSync(join(parent, `prk-v-${process.pid}-${start}-`));
  console.log(`[${new Date().toISOString()}] Created test scratch ${path}`);
  return { path, close: () => removeIfIdle(path, "Removed", process.pid) };
}

function removeIfIdle(path, action, ignorePid) {
  const pid = scratchProcess(path, ignorePid);
  const time = new Date().toISOString();
  if (pid) {
    console.warn(`[${time}] Kept test scratch ${path}: still in use by PID ${pid}`);
    return false;
  }
  rmSync(path, { recursive: true, force: true });
  console.log(`[${time}] ${action} test scratch ${path}`);
  return true;
}
