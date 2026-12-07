import type { UiContext } from "../ui-types.ts";

export function readWaitSummary(ctx: UiContext): string | undefined {
  const dialog = [...ctx.dialogs.values()].at(-1);
  if (dialog) return dialog.ask?.questions.map(({ question }) => question).join("\n") || dialog.message || dialog.title;
  return ctx.custom?.component ? ctx.custom.options?.blocked?.message : undefined;
}
