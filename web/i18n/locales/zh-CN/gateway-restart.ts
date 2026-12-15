export default {
  dialog: {
    title: "重启 Gateway",
    interrupted: "所有会话正在进行的回复会中断，结果未知，不会重放。",
    shutdown: "Gateway 正常停止时会关闭 kernel 和模型终端（Python 变量丢失），人工终端和文件保留；卡死被强制结束时 kernel 保留。",
    reconnect: "页面会自动重连。",
    cancel: "取消",
    confirm: "重启",
  },
  settings: {
    title: "重启 Gateway",
    done: "已重启",
    action: "重启",
    unconfigured: "未配置 gateway.systemdUnit。",
  },
  failure: {
    unconfigured: "未配置 gateway.systemdUnit。",
    timeout: "systemctl 超时，重启结果未知。",
    failed: "重启失败。",
  }
} as const;
