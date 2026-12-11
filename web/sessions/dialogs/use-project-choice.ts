import { useState } from "react";
import type { ProjectSnapshot } from "../../../src/gateway/wire/web-types.ts";
import type { SessionRows } from "../../workbench/store/store-types.ts";
import type { ProjectPayload } from "../sidebar/sidebar-types.ts";
import { projectCatalog } from "../sidebar/grouping/project-catalog.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import type { WorkbenchState } from "../../workbench/store/store-types.ts";

// A dialog-local option, never a Gateway project identity (which cannot contain '/').
export const DRAFT_PROJECT = "draft/project";

/** What the project dialog and the create dialog read back: a new project by name, or an existing project (`null` = ungrouped). */
export type ProjectResolution = { name: string; project?: undefined } | { name?: undefined; project: ProjectPayload | null };

export type ProjectChoice = {
  projects: ProjectSnapshot[];
  selected: string | null;
  setSelected: (id: string | null) => void;
  draft: string;
  createDraft: (name: string) => void;
  resolve: () => ProjectResolution;
};

/**
 * Draft selection shared by the project dialog and the create dialog.
 * `resolve()` returns `{ name }` (the caller decides about its id) or `{ project }`
 * (an existing `{id,name}`, or `null` = ungrouped). Names are unique; the Gateway enforces it again.
 */
export function useProjectChoice(initialId = ""): ProjectChoice {
  const activeProjects: ProjectSnapshot[] = useWorkbench((state: WorkbenchState) => state.projects);
  const sessions: SessionRows = useWorkbench((state: WorkbenchState) => state.sessions);
  const projects = projectCatalog(activeProjects, [...sessions.values()]);
  const [selected, setSelected] = useState<string | null>(initialId || null);
  const [draft, setDraft] = useState("");
  const createDraft = (name: string) => { setDraft(name); setSelected(DRAFT_PROJECT); };
  const resolve = (): ProjectResolution => {
    if (selected === DRAFT_PROJECT) return { name: draft };
    const found = projects.find((item) => item.id === selected);
    return { project: found ? { id: found.id, name: found.name } : null };
  };
  return { projects, selected, setSelected, draft, createDraft, resolve };
}
