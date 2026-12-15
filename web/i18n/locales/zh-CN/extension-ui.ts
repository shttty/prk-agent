export default {
  shake: {
    disabled: "shake 插件已关闭。", busy: "会话忙，等空闲后再 shake。",
    usage: "用法：/shake [images|thinking] [keep=非负整数] [block=正整数]",
    applied_other: "盖了 {{count}} 条，约省 {{tokensSaved}} token", empty: "没有可剪的",
  },
  countdown: { close_other: "将在 {{count}} 秒后关闭" },
  prompt: { cancel: "取消", confirm: "确认", submit: "提交" },
  todo: { label: "任务清单", completed: "全部完成" },
  toast: { close: "关闭提示" },
  node: { cancel: "取消", submit: "提交", submenuCancel: "取消" },
} as const;
