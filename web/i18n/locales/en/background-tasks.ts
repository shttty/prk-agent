export default {
  dock: {
    waiting_one: " · {{count}} awaiting an answer", waiting_other: " · {{count}} awaiting an answer",
    running_one: " running", running_other: " running",
    failed: "Failed to request a terminal interrupt.",
    label: "Background tasks",
    prefix: "Background ",
    firstSeparator: "·",
    secondSeparator: "·",
  },
  row: {
    waiting: "Awaiting answer · {{name}}",
    view: "View",
    interrupt: "Interrupt",
    stopping: "Stopping",
    held: "Stopping · {{step}}",
  },
  step: {
    timer: "Timer wait",
    socket: "Network wait",
    child: "Child process",
    task: "Async task",
    inject: "Interrupt delivery",
    syscall: "System call",
    parameters: "Call arguments",
    trace: "Checkpoint",
    isolated: "Isolated process",
  },
} as const;
