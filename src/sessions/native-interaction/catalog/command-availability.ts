import type { WireParams } from "../../../gateway/wire/wire-types.ts";
import type { NativeCode } from "../../../gateway/wire/native-code.ts";
import type { NativeAvailability, NativeTarget, StaticCommand } from "../native-types.ts";
import { wakesSleepingSession } from "./wakes-sleeping-session.ts";

export function commandAvailability(command: StaticCommand, target: NativeTarget): NativeAvailability {
  if (command.name === "fork-reply") return target.state === "closing"
    ? disabled("source-closing", "Wait for the source session to finish closing before forking a reply.")
    : { enabled: true };
  if (command.name === "name") return target.rename ? { enabled: true } : disabled("rename-unavailable", "Gateway session rename is unavailable.");
  if (command.name === "new" && !(target.state === "sleeping" || (target.state === "closed" && target.readOnly))
    && (target.readOnly || target.state !== "idle" || !target.session
    || !target.session.isIdle || target.session.isCompacting || target.session.pendingMessageCount > 0
    || target.host?.isIdle === false)) {
    return disabled("source-not-idle", "Creating a session requires an idle source session.");
  }
  if (command.name === "llama") return disabled("llama-not-loaded", "The native llama extension is not loaded in this runtime; model download/process effects remain disabled.");
  if (["trust", "login", "logout", "share", "debug", "import"].includes(command.name)) {
    return disabled("sensitive-disabled", "This sensitive external side effect requires a dedicated authorized flow and is not executed from chat.", { command: command.name });
  }
  if (command.name === "reload") {
    if (target.readOnly || !target.session || !target.host) return disabled("reload-needs-runtime", "Reload requires an active SDK runtime; it never wakes or creates one.");
    const kernel = target.host.getSnapshot(false).kernel;
    if (!target.session.isIdle || target.session.isCompacting || target.session.pendingMessageCount > 0
      || target.host.isIdle === false || kernel?.state === "busy" || kernel?.state === "starting") {
      return disabled("reload-needs-idle", "Session must be idle to reload tools and skills.");
    }
  }
  if (!target.readOnly && target.state === "sleeping"
    && (wakesSleepingSession(command.name) || ["model", "thinking", "scoped-models"].includes(command.name))) return { enabled: true };
  if (target.readOnly || target.state === "sleeping") {
    if (command.name === "new" || command.name === "clone") return { enabled: true };
    if (command.name === "export") return disabled("export-requires-active", "Native SDK export requires an active session; read-only history export is unsupported.");
    if (command.effect === "read" || command.effect === "presentation") return { enabled: true };
    return target.state === "sleeping"
      ? disabled("session-sleeping", "This operation requires an awake session.")
      : disabled("read-only", "This session is read-only history; select or create an active Gateway session before changing it.");
  }
  if (command.name === "compact") return { enabled: true };
  if (command.name === "model" || command.name === "thinking") {
    return target.session ? { enabled: true } : disabled("no-active-session", "No active SDK session.");
  }
  if (target.state !== "idle" && command.effect !== "read" && command.effect !== "presentation") return disabled("session-not-idle", `Session is ${target.state}; wait for idle before changing model, context, settings, or identity.`, { state: target.state });
  return { enabled: true };
}

function disabled(code: NativeCode, reason: string, params?: WireParams): NativeAvailability {
  return { enabled: false, reason, code, ...(params === undefined ? {} : { params }) };
}
