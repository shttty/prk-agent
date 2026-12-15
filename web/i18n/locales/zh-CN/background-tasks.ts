export default {
  dock: {
    waiting_other: " · {{count}} 待答",
    running_other: " 个运行中",
    failed: "终端中断请求失败。",
    label: "后台任务",
    prefix: "后台 ",
    firstSeparator: "·",
    secondSeparator: "·",
  },
  row: {
    waiting: "待答 · {{name}}",
    view: "查看",
    interrupt: "中断",
    stopping: "停止中",
    held: "停止中 · {{step}}",
  },
  step: {
    timer: "定时等待",
    socket: "网络等待",
    child: "子进程",
    task: "异步任务",
    inject: "中断投递",
    syscall: "系统调用",
    parameters: "调用参数",
    trace: "检查点",
    isolated: "隔离进程",
  },
} as const;
