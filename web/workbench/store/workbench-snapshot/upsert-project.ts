import { activeLanguage } from "../../../i18n/language-preference.ts";
import type { ProjectSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import type { StoreContext } from "../store-context-types.ts";
import { patch } from "../updates/patch.ts";

/** Insert or replace one active project in workbench state while keeping display-name order. */
export function upsertProject(ctx: StoreContext, project: ProjectSnapshot) {
  const projects = [...ctx.state.projects.filter((item) => item.id !== project.id), project]
    .sort((left, right) => left.name.localeCompare(right.name, activeLanguage));
  patch(ctx, { projects });
}
