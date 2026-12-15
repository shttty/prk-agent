export default {
  closeError: "关闭错误提示",
  detail: "详情",
  stack: { expand: "展开提示", collapse: "收起提示" },
  modelFallback: { notice: "原模型 {{previousModel}} 不可用，已改用默认模型 {{model}}。", choose: "选择模型", acknowledge: "确认" },
  environment: {
    preparing: "正在准备环境…",
    transferring: "正在准备环境… {{transferred}} / {{total}} · {{percent}}%",
  },
  catalogUnavailable: "原生能力目录不可用：{{error}}",
  startFailed: "无法启动。",
  startFailedWithReason: "无法启动。 {{reason}}",
} as const;
