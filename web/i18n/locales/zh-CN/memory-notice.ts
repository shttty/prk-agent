export default {
  command: { summary: "切换本会话内置记忆的只读模式" },
  action: { add: "新增", replace: "修改", remove: "删除", plus: "+", changed: "改", deleted: "删" },
  update: { control: "规矩已更新：{{details}}", memory: "记忆已更新：{{details}}", separator: " · " },
  changes: {
    before: "改前",
    added: "新增",
    after: "改后",
    instanceHeading: "{{target}} · {{instance}} · {{action}}",
    heading: "{{target}} · {{action}}",
  },
} as const;
