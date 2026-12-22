import type { WireParams } from "../../../gateway/wire/wire-types.ts";
import type { NativeCode } from "../../../gateway/wire/native-code.ts";
import type { NativeAvailability, NativeTarget, StaticCommand } from "../native-types.ts";
import { wakesSleepingSession } from "./wakes-sleeping-session.ts";

export function commandAvailability(command: StaticCommand, target: NativeTarget): NativeAvailability {
  if (command.name === "fork-reply") return target.state === "closing"
    ? disabled("source-closing")
    : { enabled: true };
  if (command.name === "name") return target.rename ? { enabled: true } : disabled("rename-unavailable");
  if (command.name === "new" && !(target.state === "sleeping" || (target.state === "closed" && target.readOnly))
    && (target.readOnly || target.state !== "idle" || !target.session
    || !target.session.isIdle || target.session.isCompacting || target.session.pendingMessageCount > 0
    || target.host?.isIdle === false)) {
    return disabled("source-not-idle");
  }
  if (command.name === "llama") return disabled("llama-not-loaded");
  if (["trust", "login", "logout", "share", "debug", "import"].includes(command.name)) {
    return disabled("sensitive-disabled", { command: command.name });
  }
  if (command.name === "reload") {
    if (target.readOnly || !target.session || !target.host) return disabled("reload-needs-runtime");
    const kernel = target.host.getSnapshot(false).kernel;
    if (!target.session.isIdle || target.session.isCompacting || target.session.pendingMessageCount > 0
      || target.host.isIdle === false || kernel?.state === "busy" || kernel?.state === "starting") {
      return disabled("reload-needs-idle");
    }
  }
  if (!target.readOnly && target.state === "sleeping"
    && (wakesSleepingSession(command.name) || ["model", "thinking", "scoped-models"].includes(command.name))) return { enabled: true };
  if (target.readOnly || target.state === "sleeping") {
    if (command.name === "new" || command.name === "clone") return { enabled: true };
    if (command.name === "export") return disabled("export-requires-active");
    if (command.effect === "read" || command.effect === "presentation") return { enabled: true };
    return target.state === "sleeping"
      ? disabled("session-sleeping")
      : disabled("read-only");
  }
  if (command.name === "compact") return { enabled: true };
  if (command.name === "model" || command.name === "thinking") {
    return target.session ? { enabled: true } : disabled("no-active-session");
  }
  if (target.state !== "idle" && command.effect !== "read" && command.effect !== "presentation") return disabled("session-not-idle", { state: target.state });
  return { enabled: true };
}

function disabled(code: NativeCode, params?: WireParams): NativeAvailability {
  return { enabled: false, code, ...(params === undefined ? {} : { params }) };
}
