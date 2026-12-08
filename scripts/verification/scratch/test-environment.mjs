import { mkdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";

export function testEnvironment(folder, scratch) {
  const [home, temp, prk, crash] = ["h", "t", "p", "crash"].map((name) => join(folder, name));
  for (const directory of [home, temp, prk, crash]) mkdirSync(directory, { mode: 0o700 });
  const runtime = process.env.XDG_RUNTIME_DIR;
  // systemctl --user uses the private manager socket directly, not DBUS_SESSION_BUS_ADDRESS.
  if (runtime) {
    mkdirSync(join(temp, "systemd"));
    symlinkSync(join(runtime, "systemd", "private"), join(temp, "systemd", "private"));
  }
  return {
    SHELL: "/bin/bash", HOME: home, PRK_HOME: prk, TMPDIR: temp, XDG_RUNTIME_DIR: temp,
    BREAKPAD_DUMP_LOCATION: crash,
    DBUS_SESSION_BUS_ADDRESS: process.env.DBUS_SESSION_BUS_ADDRESS ?? (runtime ? `unix:path=${join(runtime, "bus")}` : undefined),
    PRK_TEST_SCRATCH: scratch, PI_OFFLINE: "1", PYTHONDONTWRITEBYTECODE: "1",
  };
}
