import type { HostContext } from "../host/host-state.ts";
import type { ProjectSnapshot } from "./project-types.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";

type ProjectEventPayload =
  | { readonly type: "project_changed"; readonly project: ProjectSnapshot }
  | { readonly type: "project_removed"; readonly projectId: string };

/** Broadcast an active-project change or removal over the Gateway collection stream. */
export function publishProjectEvent(ctx: HostContext, payload: ProjectEventPayload): void {
  const timestamp = new Date().toISOString();
  if (payload.type === "project_changed") {
    publishCollectionEvent(ctx, { type: "project_changed", timestamp, details: { project: payload.project } });
  } else {
    publishCollectionEvent(ctx, { type: "project_removed", timestamp, details: { projectId: payload.projectId } });
  }
}
