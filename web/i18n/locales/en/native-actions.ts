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
    failed: "Native action failed.",
    activity: "Native action · {{status}}",
    reload: "Reloaded.",
    tree: "Rolled back to before this message.",
    clone: "Cloned as a new session.",
    invalid: "Invalid action result.",
    dequeued_one: "Moved {{count}} queued message back to the composer.", dequeued_other: "Moved {{count}} queued messages back to the composer.",
    empty: "No queued messages.",
    copied: "Native content copied.",
    copyFailed: "Copy failed. Copy manually.",
    shown: "Message images are now visible in the browser.",
    hidden: "Message images are now hidden in the browser.",
    exported: "Exported {{filename}}."
  },
  cancel: {
    requested: "Cancellation requested.",
    failed: "Failed to cancel native action."
  },
  execute: {
    failed: "Native action failed."
  },
  catalog: {
    failed: "Failed to load command catalog.",
    unavailable: "Native capability catalog unavailable."
  }
} as const;
