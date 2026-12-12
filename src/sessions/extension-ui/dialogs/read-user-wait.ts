import type { KernelCellIdentity } from "../../../kernel/kernel-types.ts";
import type { UserWait, UiContext } from "../ui-types.ts";

export function readUserWait(ctx: UiContext, concurrentCells: readonly KernelCellIdentity[]): UserWait {
  const dialogs = [...ctx.dialogs.values()];
  const asking = dialogs.some((dialog) => dialog.kind === "ask");
  const blocked = (ctx.custom?.component !== undefined && ctx.custom.options?.blocked !== undefined)
    || dialogs.some(({ ask }) => !ask || !concurrentCells.some((cell) => cell.kernelId === ask.kernelId && cell.cellId === ask.cellId));
  return { ...(asking ? { asking: true } : {}), ...(blocked ? { blocked: true } : {}) };
}
