import type { ExecutionTargetFacts } from "../../config/execution-target/target-types.ts";
import { DEFAULT_TARGET_CONNECTION_OPTIONS } from "../../config/target-connection/target-connection-options.ts";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { TargetEnvironmentLease } from "./connection-types.ts";
import { executeProbe } from "./execute-probe.ts";

const probe = `import json, os, platform, pwd, shlex, socket, sys
account = pwd.getpwuid(os.geteuid())
release = {}
for path in ("/etc/os-release", "/usr/lib/os-release"):
    if os.path.isfile(path):
        with open(path, encoding="utf-8") as file:
            release = dict(item.split("=", 1) for item in shlex.split(file.read(), comments=True) if "=" in item)
        break
distribution = release.get("PRETTY_NAME") or release.get("NAME") or (platform.system() + " " + platform.release())
version = release.get("VERSION_ID") or release.get("BUILD_ID")
if version and version not in distribution:
    distribution += " " + version
print(json.dumps(dict(hostname=socket.gethostname(), username=account.pw_name, home=os.path.expanduser("~"),
    shell=account.pw_shell, architecture=platform.machine(), executable=sys.executable,
    distribution=distribution,
    pythonVersion=".".join(map(str, sys.version_info[:3])))))`;

export async function inspectPython(lease: TargetEnvironmentLease, python: string,
  timeoutMs = DEFAULT_TARGET_CONNECTION_OPTIONS.requestTimeoutMs): Promise<ExecutionTargetFacts> {
  const output = await executeProbe(lease, [python, "-I", "-c", probe], timeoutMs);
  const facts: ExecutionTargetFacts = JSON.parse(output);
  const version = facts.pythonVersion;
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
  if (!match || Number(match[1]) < 3 || (Number(match[1]) === 3 && Number(match[2]) < 9)) {
    throw new WireError("INVALID_REQUEST", "Python 3.9 or newer is required.", { reason: "python-version", version });
  }
  return facts;
}
