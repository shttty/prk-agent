import type { UiContext, ToolExecutionSnapshot } from "../ui-types.ts";

export function getToolExecution(ctx: UiContext, id: string): ToolExecutionSnapshot | undefined {
  const execution = ctx.executions.get(id);
  if (!execution) return undefined;
  const { toolName, args, result, partial, isError } = execution;
  return { toolName, args, partial, isError, ...(result === undefined ? {} : { result }) };
}
