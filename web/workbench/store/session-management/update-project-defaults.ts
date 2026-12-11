import type { ProjectDefaults, ProjectSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { postJson } from "../requests/post-json.ts";
import { normalizeProject } from "../../payloads/normalize-project.ts";
import { upsertProject } from "../workbench-snapshot/upsert-project.ts";

/** Save or clear a project's default instance and working directory; affects future sessions only. */
export async function updateProjectDefaults(ctx: StoreContext, projectId: string, defaults: ProjectDefaults): Promise<ProjectSnapshot> {
  const body = await postJson(`${ctx.apiRoot}/projects/${encodeURIComponent(projectId)}/defaults`, defaults);
  const project = normalizeProject(body);
  if (!project) throw new Error("项目默认目录保存结果未确认。");
  upsertProject(ctx, project);
  return project;
}
