export default {
  completion: {
    completed: "已完成",
    failed: "执行失败",
    cancelled: "已停止",
    canceled: "已停止",
    unknown: "结果未知",
    missing: "状态未知"
  },
  display: {
    unnamed: "未命名实例",
    unavailable: "[结果无法显示]",
    omitted: "[已省略]",
    trimmed: "{{text}}\n…（内容过长，已省略）",
    exactUnavailable: "[结果无法显示]",
    historyCall: "历史消息",
    historyResult: "历史消息"
  }
} as const;
