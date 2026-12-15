import type { HostContext } from "../../host/host-state.ts";
import type { TargetConnection, InspectTargetResult } from "../instance-types.ts";
import { discoveryConnection } from "../resolve-discovery-connection.ts";
import { createTargetEnvironments } from "../../../target-environment/connection/assemble-environments.ts";
import { executeProbe } from "./execute-probe.ts";
import { WireError } from "../../wire/create-error.ts";
import type { TargetEnvironmentLease } from "../../../target-environment/connection/connection-types.ts";
import { TargetUnreachableError } from "../../../target-channel/connection-error/create-target-unreachable-error.ts";

export async function inspectTarget(ctx: HostContext, { connection }: { connection: TargetConnection }): Promise<InspectTargetResult> {
  const input = discoveryConnection(connection, ctx.host.config.limits);
  const { gateway, http, targetConnection, targetCacheRoot } = ctx.host.config;
  const clientMs = Math.max(gateway.requestTimeoutMs, http.requestTimeoutMs);
  // Allow time for wrapper retirement (up to 3 s) and the response.
  const budget = clientMs - Math.min(4000, Math.ceil(clientMs / 4));
  const startup = new AbortController();
  let stage = "connection";
  let started = Date.now();
  const environments = createTargetEnvironments({
    resolve: () => input, targetCacheRoot, startupSignal: startup.signal,
    onLog: (_, text) => console.error(`[${new Date().toISOString()}] Target inspection ${stage}:`, text.trimEnd()),
    onEvent: (_, event) => {
      if (event.kind === "detected") { stage = "deployment"; started = Date.now(); }
      if (event.kind === "deployment" || event.kind === "failure") {
        console.error(`[${new Date().toISOString()}] Target inspection`, JSON.stringify({ stage, elapsedMs: Date.now() - started, ...event }));
      }
      if (event.kind === "deployment") stage = "handshake";
    },
  });
  let lease: TargetEnvironmentLease | undefined;
  let failure: WireError | undefined;
  function expire() {
    failure = new WireError("TARGET_UNREACHABLE", `Target inspection timed out during ${stage}.`, { reason: "timeout", stage });
    startup.abort(failure);
    // release() awaits the same retirement in finally.
    if (lease) void lease.retire(failure);
  }
  const timer = setTimeout(expire, budget);
  let probeTimer: NodeJS.Timeout | undefined;
  try {
    lease = await environments.acquire("draft");
    stage = "inspection";
    const timeout = targetConnection.requestTimeoutMs;
    probeTimer = setTimeout(expire, timeout);
    if (connection.cwd !== undefined) {
      const opened = await lease.connection.request("opendir", { path: connection.cwd }, { signal: lease.signal });
      await lease.connection.request("close", { handle: opened.json.handle }, { session: opened.session });
    }
    const output = await executeProbe(lease, ["/bin/sh", "-c", 'hostname; command -v python3 || :; for p in "$HOME/.venv/bin/python" "$HOME/venv/bin/python" "$1/.venv/bin/python"; do if test -x "$p"; then printf "%s\\n" "$p"; fi; done', "prk-inspect", connection.cwd ?? "/"], timeout);
    const [hostname = "", ...candidates] = output.split("\n");
    let python: InspectTargetResult["python"];
    if (connection.python !== undefined) {
      const version = await executeProbe(lease, [connection.python, "-I", "-c", "import sys; print('.'.join(map(str, sys.version_info[:3])))"], timeout);
      const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(version);
      if (!match || Number(match[1]) < 3 || (Number(match[1]) === 3 && Number(match[2]) < 9)) {
        throw new WireError("INVALID_REQUEST", "Python 3.9 or newer is required.", { reason: "python-version", version });
      }
      python = { path: connection.python, version };
    }
    if (failure) throw failure;
    return { hostname, platform: lease.info.os, home: lease.info.home,
      pythonCandidates: [...new Set(candidates.filter((path) => path.startsWith("/")))], ...(python ? { python } : {}) };
  } catch (error) {
    if (!failure && error instanceof TargetUnreachableError) {
      const { category: reason } = error.details;
      const status = reason === "timeout" ? "timed out" : "failed";
      failure = new WireError(error.code, `Target inspection ${status} during ${stage}.`, { reason, stage });
    }
    console.error(`[${new Date().toISOString()}] Target inspection ${stage}:`, failure?.message ?? error, error instanceof Error && error.cause instanceof Error ? error.cause.message : "");
    throw failure ?? error;
  } finally {
    clearTimeout(timer);
    clearTimeout(probeTimer);
    await lease?.release();
  }
}
