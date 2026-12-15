export default {
  builtin: {
    gated: "Delegate only when the user, project rules, or a skill explicitly requires it.",
    restrained: "Investigate first. Delegate only for multiple independent tasks or extensive reading.",
    eager: "Delegate once the plan is ready, even for a single large task, with only three types of exceptions.",
    always: "Only plan, assign work, review diffs, and integrate. Delegate even small tasks.",
    triage: "main triage: send routine tasks and research to lightweight temporary child sessions and project development to top-level project sessions.",
  },
  delegationHint: { unknown: "This level is not in the current list." },
  delegationConstants: {
    option: "{{value}} · {{summary}}",
    label: "Delegation level",
    unset: "Do not inject",
    description: "No delegation policy for this role; it focuses on its own task by default",
  },
} as const;
