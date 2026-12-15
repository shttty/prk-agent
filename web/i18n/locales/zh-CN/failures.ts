export default {
  operation: {
    execution: "执行失败：{{error}}",
    unknown: "未知错误",
    request: "模型请求失败：{{error}}",
    connection: "模型服务连接失败：{{error}}",
    connectionContext: "模型服务连接失败（{{detail}}）：{{error}}",
  },
  phase: {
    label: "{{phase}}阶段",
    connect: "连接",
    open: "握手",
    send: "发送",
    receive: "接收",
  },
} as const;
