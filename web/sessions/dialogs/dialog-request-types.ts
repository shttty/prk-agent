import type { ProjectPayload } from "../sidebar/sidebar-types.ts";

/** What the shell asks the session dialog to show: `targetName` is the session (or instance, for create) it is about. */
export type DialogRequest =
  | { type: "create" | "create-main"; targetName?: string; project?: ProjectPayload }
  | { type: "create-project"; targetName?: string }
  | { type: "project" | "rename" | "derivation" | "archive" | "retarget" | "switch-cwd"; targetName?: string }
  | { type: "rename-project" | "project-defaults" | "archive-project" | "project-memory"; targetName?: string; project: ProjectPayload };
