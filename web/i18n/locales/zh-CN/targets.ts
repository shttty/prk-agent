export default {
  browse: {
    invalid: "服务未返回有效的目录结果。"
  },
  remove: {
    deleted: "实例配置已删除。",
    failed: "实例删除失败。",
    unconfirmed: "实例删除未确认。"
  },
  config: {
    deploymentUnconfirmed: "远端环境状态未确认。",
    invalid: "服务未返回匹配的实例配置。",
    invalidInspection: "服务未返回有效的验证结果。"
  },
  reload: {
    refreshed: "实例配置已刷新。",
    failed: "实例配置刷新失败。",
    unconfirmed: "实例配置刷新未确认。"
  },
  save: {
    saved: "实例已保存。",
    added: "实例已添加。",
    failed: "实例保存失败。",
    unconfirmed: "实例配置保存未确认。"
  }
} as const;
