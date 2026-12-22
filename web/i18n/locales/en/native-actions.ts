export default {
  reload: {
    unavailable: "Reload cancelled. The session is unavailable.",
    connectionFailed: "Reload cancelled. Could not connect to the session.",
    switched: "Reload cancelled because you switched sessions.",
    busy: "Reload cancelled. The session is busy.",
    failed: "Reload failed. Check the session status."
  },
  result: {
    sessionFile: "Session file",
    failed: "Action failed.",
    reload: "Reloaded.",
    tree: "Rolled back to before this message.",
    clone: "Cloned as a new session.",
    invalid: "Invalid action result.",
    dequeued_one: "Moved {{count}} queued message back to the composer.", dequeued_other: "Moved {{count}} queued messages back to the composer.",
    empty: "No queued messages.",
    copied: "Copied.",
    copyFailed: "Copy failed. Copy manually.",
    shown: "Message images are now visible in the browser.",
    hidden: "Message images are now hidden in the browser.",
    exported: "Exported {{filename}}."
  },
  activity: { completed: "Command finished", running: "Command running", failed: "Action failed", cancelled: "Action canceled", unavailable: "Can’t run this now", unknown: "Outcome unknown" },
  cancel: {
    requested: "Cancellation requested.",
    failed: "Couldn’t cancel."
  },
  execute: {
    failed: "Action failed."
  },
  catalog: {
    failed: "Couldn’t load the command list.",
    unavailable: "Couldn’t load the command list."
  }
} as const;
