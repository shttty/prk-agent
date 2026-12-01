import { randomUUID } from "node:crypto";
import type { KernelContext } from "../kernel-state.ts";
import { memoryLimitBytes } from "../../config/kernel/parse-memory-limit-bytes.ts";
import { pythonBootstrapRemote, runPythonBootstrapCommand } from "../../target-environment/python/run-python-bootstrap-command.ts";
import type { KernelMemoryApproval } from "../kernel-types.ts";

export async function raiseMemoryLimit(ctx: KernelContext, max: string, reason: string, approve: KernelMemoryApproval, signal?: AbortSignal) {
  const process = ctx.process;
  const requestId = randomUUID();
  const log = (event: string, detail: unknown) => console.info(`[${new Date().toISOString()}] kernel_memory`, JSON.stringify({ event, requestId, target: ctx.configuration.target, generation: process?.generation, max, detail }));
  log("requested", reason);
  let failure = "request-failed";
  try {
    const bytes = memoryLimitBytes(max);
    if (!reason.trim()) throw new Error("A reason is required.");
    if (!process?.scoped || !process.pid || process.retired) throw new Error("A running scoped kernel is required.");
    const lifetime = AbortSignal.any([process.retirement.signal, process.lease.signal, ...(signal ? [signal] : [])]);
    const remote = pythonBootstrapRemote(process.lease);
    async function run(argv: string[]) {
      lifetime.throwIfAborted();
      const { exitCode, output } = await runPythonBootstrapCommand(remote, lifetime, argv);
      if (exitCode !== 0) throw new Error(`${argv[0]} failed (exit ${exitCode}): ${output.trim()}`);
      return output.trim();
    }
    const group = await run(["systemctl", "--user", "show", "--property=ControlGroup", "--value", process.scope]);
    if (!group.startsWith("/") || !group.endsWith(`/${process.scope}`)) throw new Error("Cannot locate the kernel scope on the target.");
    const readMax = () => run(["cat", `/sys/fs/cgroup${group}/memory.max`]);
    const current = await readMax();
    if (current === "max" || bytes <= memoryLimitBytes(current)) throw new Error(`Requested limit must exceed the current memory.max (${current}).`);
    failure = "voided";
    if (!await approve({ requestId, current, max, reason }, lifetime)) {
      failure = "rejected";
      throw new Error("Kernel memory approval was not granted.");
    }
    log("approved", current);
    failure = "execution-failed";
    lifetime.throwIfAborted();
    if (await readMax() !== current) throw new Error("Scope limit changed during approval; request again.");
    await run(["systemctl", "--user", "set-property", "--runtime", process.scope, `MemoryMax=${max}`]);
    const actual = await readMax();
    if (memoryLimitBytes(actual) <= memoryLimitBytes(current)) throw new Error(`Scope did not increase: memory.max=${actual}.`);
    log("applied", actual);
    return actual;
  } catch (error) {
    log(failure, String(error));
    throw error;
  }
}
