export default {
  activity: {
    errorDetail: "{{operationId}} · {{error}}",
    rejectedMessage: "请求被拒绝，消息未发送。",
    rejected: "请求被拒绝",
    cancelling: "已请求取消 · 尚未代表完成",
    cleanup: "会话已结束 · 资源清理未确认",
    completed: "操作终态 · {{status}}"
  },
  snapshot: {
    invalid: "服务返回的会话快照格式无效。"
  },
  history: {
    invalid: "服务返回的历史分页格式无效。",
    boundary: "历史分页边界无效。",
    failed: "读取更早历史失败。",
    invalidThrough: "服务返回的历史分页格式无效。",
    boundaryThrough: "历史分页边界无效。",
    throughFailed: "读取目标轮次失败。"
  },
  connection: {
    unsupported: "浏览器不支持实时连接。",
    failed: "读取会话失败，请重试。"
  },
  refresh: {
    invalid: "服务返回的历史分页格式无效。",
    failed: "读取最新历史失败。"
  }
} as const;
