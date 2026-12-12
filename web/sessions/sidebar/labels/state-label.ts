export const STATUS_LABELS: Record<string, string> = {
  idle: "空闲",
  sleeping: "休眠",
  waking: "唤醒中",
  starting: "启动中",
  running: "执行中",
  background: "后台运行中",
  detached: "脱管进程",
  cancel_requested: "取消请求中",
  closing: "关闭中",
  closed: "已关闭",
  ended: "已结束",
  unavailable: "不可用",
  not_started: "未启动",
};

export function stateLabel(value: string | undefined): string {
  return (value && STATUS_LABELS[value]) || value || "—";
}
