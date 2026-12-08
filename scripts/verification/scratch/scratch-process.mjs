import { readFileSync, readdirSync, readlinkSync } from "node:fs";

export function scratchProcess(path, ignorePid) {
  for (const pid of readdirSync("/proc")) {
    if (!/^\d+$/.test(pid) || Number(pid) === ignorePid) continue;
    const proc = `/proc/${pid}`;
    const cwd = available(() => readlinkSync(`${proc}/cwd`));
    if (isWithin(cwd, path)) return pid;
    // The inherited marker covers idle children, even those that have not opened any files yet.
    const env = available(() => readFileSync(`${proc}/environ`));
    if (env?.includes(`PRK_TEST_SCRATCH=${path}\0`)) return pid;
    // Some children replace their environment; Chromium helpers may not expose it at all.
    const argv = available(() => readFileSync(`${proc}/cmdline`, "utf8"));
    if (argv?.includes(`${path}/`) || argv?.split("\0").includes(path)) return pid;
    for (const fd of available(() => readdirSync(`${proc}/fd`)) ?? []) {
      const target = available(() => readlinkSync(`${proc}/fd/${fd}`));
      if (isWithin(target, path)) return pid;
    }
    const maps = available(() => readFileSync(`${proc}/maps`, "utf8"));
    if (maps?.includes(` ${path}/`)) return pid;
  }
}

function isWithin(target, path) {
  return target === path || target?.startsWith(`${path}/`);
}

function available(read) {
  try { return read(); }
  catch (error) {
    if (!["ENOENT", "ESRCH", "EACCES", "EPERM", "EINVAL"].includes(error.code)) throw error;
  }
}
