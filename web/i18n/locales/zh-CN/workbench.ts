export default {
  extension: {
    updateDetail: "插件界面更新失败。 {{detail}}",
    failedDetail: "插件操作失败。 {{detail}}",
    update: "插件界面更新失败。",
    unavailable: "插件界面已失效。",
    failed: "插件操作失败。"
  },
  content: {
    unavailable: "会话内容不可用。",
    mismatch: "工具内容不属于当前会话。",
    updated: "工具内容已更新，请重试。",
    switched: "当前会话历史已切换。"
  },
  snapshot: {
    unconfirmed: "配置变更结果未确认。",
    invalidPolicies: "工作台快照的委派档位格式无效。",
    policiesFailed: "未更新委派档位：工作台推送格式无效。",
    invalidModels: "服务返回了无效的模型目录。",
    modelsFailed: "可用模型加载失败。",
    invalid: "工作台快照格式无效。",
    invalidRefresh: "服务返回了无效的模型目录。",
    missingSession: "该会话不存在。"
  }
} as const;
