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
    failed: "原生操作失败。",
    activity: "原生操作 · {{status}}",
    reload: "已重新加载。",
    tree: "已回到这条消息之前。",
    clone: "已复制为新会话。",
    invalid: "操作结果无效。",
    dequeued_other: "已将 {{count}} 条排队消息移回输入框。",
    empty: "没有排队消息。",
    copied: "已复制原生内容。",
    copyFailed: "复制失败，请手动复制。",
    shown: "已在浏览器中显示消息图片。",
    hidden: "已在浏览器中隐藏消息图片。",
    exported: "已导出 {{filename}}。"
  },
  cancel: {
    requested: "已请求取消。",
    failed: "原生操作取消失败。"
  },
  execute: {
    running: "正在执行…",
    failed: "原生操作失败。"
  },
  catalog: {
    failed: "读取命令目录失败。",
    unavailable: "原生能力目录不可用。"
  }
} as const;
