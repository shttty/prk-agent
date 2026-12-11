import type { ProjectArchiveResult } from "../../../gateway/archives/archive-types.ts";
import type { PublicExecutionTarget } from "../../../gateway/instances/instance-types.ts";
import type { ModelCatalog, ModelCatalogRefresh } from "../../../gateway/models/model-types.ts";
import type { CreateProjectRequest, ProjectDefaults, ProjectSnapshot } from "../../../gateway/projects/project-types.ts";

export interface WorkbenchAdmin {
  createProject(request: CreateProjectRequest): ProjectSnapshot;
  updateProject(projectId: string, defaults: ProjectDefaults): ProjectSnapshot;
  renameProject(projectId: string, name: string): { readonly ok: true };
  archiveProject(projectId: string, request: { readonly confirm: true }): Promise<ProjectArchiveResult>;
  unarchiveProject(projectId: string): ProjectSnapshot;
  renameSession(sessionId: string, label: string): Promise<void>;
  archiveSession(sessionId: string, request: { readonly confirm: true }): Promise<{ group: string }>;
  unarchiveSession(group: string): Promise<{ readonly ok: true }>;
  changeSessionModel(sessionId: string, change: { action: "model"; model: string } | { action: "thinking"; level: string }): Promise<void>;
  listInstances(): readonly PublicExecutionTarget[];
  modelCatalog(): Promise<ModelCatalog>;
  modelCatalogRefresh(): Promise<ModelCatalogRefresh>;
}
