import type { KernelContext } from "../kernel-state.ts";

export function workspaceFile(ctx: KernelContext, name: string) {
  const file = ctx.fileCallback.getStore();
  return file?.name === name && file.active() ? file : undefined;
}
