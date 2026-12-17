export default {
  command: { summary: "Toggle read-only mode for built-in memory in this session" },
  action: { add: "Add", replace: "Edit", remove: "Delete", plus: "+", changed: "Edited", deleted: "Deleted" },
  update: { control: "Rules updated: {{details}}", memory: "Memory updated: {{details}}", separator: " · " },
  changes: {
    before: "Before",
    added: "Added",
    after: "After",
    instanceHeading: "{{target}} · {{instance}} · {{action}}",
    heading: "{{target}} · {{action}}",
  },
} as const;
