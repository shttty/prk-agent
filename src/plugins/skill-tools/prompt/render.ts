export function renderSkillTools(options: { autoSkills: boolean; instance: string; projectId?(): string | undefined }, callable: readonly string[]): string {
  return [
    ...(callable.includes("skill_manage") && options.autoSkills ? [`Reusable procedures, judgment, pitfalls, preferences and corrections go to skill_manage. Scope: instance:${options.instance} for this machine, ${options.projectId?.() ? `project:${options.projectId()}` : "project:<projectId> when working in that project"} for project-only knowledge, and global only for genuinely portable knowledge.`] : []),
  ].join("\n");
}
