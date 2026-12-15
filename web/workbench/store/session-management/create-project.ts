import { t } from "../../../i18n/assemble-i18n.ts";
import type { CreateProjectRequest, ProjectSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { postJson } from "../requests/post-json.ts";
import { normalizeProject } from "../../payloads/normalize-project.ts";
import { upsertProject } from "../workbench-snapshot/upsert-project.ts";

/** Create a standalone active project with optional default instance and working directory. */
export async function createProject(ctx: StoreContext, request: CreateProjectRequest): Promise<ProjectSnapshot> {
  const body = await postJson(`${ctx.apiRoot}/projects`, request);
  const project = normalizeProject(body);
  if (!project) throw new Error(t("session.project.createUnconfirmed"));
  upsertProject(ctx, project);
  return project;
}
