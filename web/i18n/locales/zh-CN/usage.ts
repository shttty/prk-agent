export default {
  rows: {
    context: "上下文",
    messages: "消息",
    breakdown_other: "{{total}} 条 · 你 {{user}} · 助手 {{assistant}} · 工具调用 {{tools}}",
    history: "消息",
    historyCount_other: "{{total}} 条 · 只读历史没有 token 统计",
    tokens: "累计 token",
    details: "明细",
    tokenBreakdown: "输入 {{input}} · 输出 {{output}} · 缓存读 {{read}} · 缓存写 {{write}}",
    hitRate: "缓存命中",
    cost: "费用",
  },
  context: { missing: "SDK 还没有报告", percent: " · {{percent}}%" },
  facts: { statistics: "统计", loading: "正在读取…", unavailable: "统计", failed: "读取失败，请稍后重试。" },
} as const;
