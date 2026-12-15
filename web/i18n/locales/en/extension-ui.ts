export default {
  shake: {
    disabled: "The shake plugin is disabled.", busy: "Session busy. Wait until it’s idle to run shake.",
    usage: "Usage: /shake [images|thinking] [keep=nonnegative integer] [block=positive integer]",
    applied_one: "Masked {{count}} entry, saving about {{tokensSaved}} tokens", applied_other: "Masked {{count}} entries, saving about {{tokensSaved}} tokens", empty: "Nothing to trim",
  },
  countdown: { close_one: "Closing in {{count}} second", close_other: "Closing in {{count}} seconds" },
  prompt: { cancel: "Cancel", confirm: "Confirm", submit: "Submit" },
  todo: { label: "Task list", completed: "All done" },
  toast: { close: "Dismiss notification" },
  node: { cancel: "Cancel", submit: "Submit", submenuCancel: "Cancel" },
} as const;
