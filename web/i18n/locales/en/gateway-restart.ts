export default {
  dialog: {
    title: "Restart Gateway",
    interrupted: "Replies in progress across all sessions will be interrupted. Their outcomes will be unknown and they won’t be replayed.",
    shutdown: "A normal Gateway shutdown closes kernels and model terminals (Python variables are lost) but keeps user terminals and files. Kernels survive if the Gateway hangs and is forcibly stopped.",
    reconnect: "This page will reconnect automatically.",
    cancel: "Cancel",
    confirm: "Restart",
  },
  settings: {
    title: "Restart Gateway",
    done: "Restarted",
    action: "Restart",
    unconfigured: "gateway.systemdUnit is not configured.",
  },
  failure: {
    unconfigured: "gateway.systemdUnit is not configured.",
    timeout: "systemctl timed out. The restart outcome is unknown.",
    failed: "Restart failed.",
  }
} as const;
