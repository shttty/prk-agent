export function renderSkillTools(options: { autoSkills: boolean }, callable: readonly string[]): string {
  return options.autoSkills && callable.includes("skill_manage")
    ? "Save reusable procedures, judgment, pitfalls, preferences and corrections with skill_manage."
    : "";
}
