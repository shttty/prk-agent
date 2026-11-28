import type { StoreContext } from "../store-context-types.ts";
import type { LocalMessage } from "../store-types.ts";

/** The composer fields a send that did not go out gives back: its text ahead of anything typed since, and its sources. */
export function returnedComposer(ctx: StoreContext, { text, optimistic }: LocalMessage) {
  if (!optimistic) return {};
  const { taken, attachments, references } = optimistic;
  return {
    ...(taken.draft ? { draft: [text, ctx.state.draft].filter(Boolean).join("\n\n") } : {}),
    ...(taken.attachments ? { attachments: [...attachments, ...ctx.state.attachments] } : {}),
    ...(taken.references ? { references: [...references, ...ctx.state.references] } : {}),
  };
}
