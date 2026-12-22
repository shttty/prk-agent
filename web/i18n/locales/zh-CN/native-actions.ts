export default {
  reload: {
    unavailable: "会话不可用，已取消重载。",
    connectionFailed: "会话连接失败，已取消重载。",
    switched: "已切换会话，已取消重载。",
    busy: "会话未空闲，已取消重载。",
    failed: "重载失败，请检查会话状态。"
  },
  result: {
    sessionFile: "会话文件",
    failed: "操作失败。",
    reload: "已重新加载。",
    tree: "已回到这条消息之前。",
    clone: "已复制为新会话。",
    invalid: "操作结果无效。",
    dequeued_other: "已将 {{count}} 条排队消息移回输入框。",
    empty: "没有排队消息。",
    copied: "已复制。",
    copyFailed: "复制失败，请手动复制。",
    shown: "已在浏览器中显示消息图片。",
    hidden: "已在浏览器中隐藏消息图片。",
    exported: "已导出 {{filename}}。"
  },
  activity: { completed: "命令已完成", running: "命令执行中", failed: "操作失败", cancelled: "操作已取消", unavailable: "现在不能执行", unknown: "结果未知" },
  cancel: {
    requested: "已请求取消。",
    failed: "取消失败。"
  },
  execute: {
    failed: "操作失败。"
  },
  catalog: {
    failed: "命令列表加载失败。",
    unavailable: "命令列表加载失败。"
  }
} as const;
