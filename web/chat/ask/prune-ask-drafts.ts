import { saved } from "./ask-draft-memory.ts";

/** Forget expired drafts and the drafts of `session`'s asks that are no longer waiting (answered, timed out, stopped). */
export function pruneAskDrafts(session: string, liveIds: readonly string[]) {
  saved.prune(session, liveIds);
}
