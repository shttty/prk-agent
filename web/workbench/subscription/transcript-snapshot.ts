import type { WorkbenchState } from "../store/store-types.ts";

/** The warm snapshot is for transcript presentation only, never for session actions or stream ordering. */
export function transcriptSnapshot(state: WorkbenchState) {
  return state.session.snapshot ?? state.session.cachedDisplay?.snapshot;
}
