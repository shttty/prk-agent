import type { WorkbenchState } from "./store-types.ts";
import { initialSession } from "./initial-session.ts";
import { initialViewMode } from "./view-mode/initial-view-mode.ts";

export function initialState(): WorkbenchState {
  return {
    service: "loading",
    targets: [],
    sessions: new Map(),
    projects: [],
    archive: [],
    unreadableSessions: [],
    entries: [],
    delegationPolicies: {},
    selectedSessionId: null,
    session: initialSession(),
    extensionUiRenderIntervalMs: null,
    telemetry: null,
    telemetryReports: null,
    gatewayRestartUnit: null,
    authEnabled: false,
    workbenchLinkLosses: 0,
    workbenchLinked: false,
    reconnectAt: null,
    linkLost: null,
    viewMode: initialViewMode(),
    modelCatalog: { value: null, loading: false, error: null },
    attachments: [],
    references: [],
    showImages: true,
    draft: "",
    pending: new Set(),
    queue: "steer",
    presentation: null,
  };
}
