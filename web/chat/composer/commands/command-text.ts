// Presentation policy for the "/" command menu.
//
// The Gateway capability catalog stays the authority on which commands exist.
// This module decides which builtins the Web composer advertises, and explains
// their usage. A builtin is advertised only when it (1) actually executes
// from Web chat and (2) has no dedicated control elsewhere in the UI. Everything
// else stays out of the menu; if the user types it anyway, the composer says where
// to go instead.

/**
 * Advertised builtins. `summary` is the one-to-two line text under the command
 * name; `help` (optional) opens the detail dialog from the row's corner button.
 */
const COMMAND_HELP_KEYS = {
  compact: {
    summary: "composer.compact.summary",
    help: {
      usage: ["/compact", "composer.compact.example"],
      body: [
        "composer.compact.body",
        "composer.compact.instructions",
      ],
      notes: [
        "composer.compact.cost",
        "composer.compact.interrupt",
        "composer.compact.history",
      ],
    },
  },
} as const;
export const COMMAND_HELP: Partial<Record<string, (typeof COMMAND_HELP_KEYS)[keyof typeof COMMAND_HELP_KEYS]>> = COMMAND_HELP_KEYS;

/** Builtins that exist but are not advertised, and where the user should go instead. */
const COMMAND_ELSEWHERE_KEYS = {
  model: "composer.redirect.model",
  thinking: "composer.redirect.thinking",
  name: "composer.redirect.name",
  new: "composer.redirect.new",
  copy: "composer.redirect.copy",
  tree: "composer.redirect.tree",
  fork: "composer.redirect.fork",
  session: "composer.redirect.session",
  export: "composer.redirect.export",
  clone: "composer.redirect.clone",
  hotkeys: "composer.redirect.hotkeys",
  changelog: "composer.redirect.changelog",
  quit: "composer.redirect.quit",
  "scoped-models": "composer.redirect.scopedModels",
} as const;
export const COMMAND_ELSEWHERE: Partial<Record<string, (typeof COMMAND_ELSEWHERE_KEYS)[keyof typeof COMMAND_ELSEWHERE_KEYS]>> = COMMAND_ELSEWHERE_KEYS;

export const SETTINGS_LOCATION = "composer.redirect.settings";

/** Web keyboard and input help, shown from the composer's + menu. */
export const SHORTCUTS = [
  ["composer.shortcuts.sendKey", "composer.shortcuts.send"],
  ["composer.shortcuts.newlineKey", "composer.shortcuts.newline"],
  ["composer.shortcuts.runningKey", "composer.shortcuts.running"],
  ["composer.shortcuts.alternateKey", "composer.shortcuts.alternate"],
  ["composer.shortcuts.stopKey", "composer.shortcuts.stop"],
  ["composer.shortcuts.historyKey", "composer.shortcuts.history"],
  ["composer.shortcuts.commandsKey", "composer.shortcuts.commands"],
  ["composer.shortcuts.fileKey", "composer.shortcuts.file"],
  ["composer.shortcuts.sessionKey", "composer.shortcuts.session"],
  ["composer.shortcuts.pasteKey", "composer.shortcuts.paste"],
] as const;

const UNSUPPORTED_REASON_KEYS = {
  llama: "composer.redirect.llama",
} as const;
export const UNSUPPORTED_REASON: Partial<Record<string, (typeof UNSUPPORTED_REASON_KEYS)[keyof typeof UNSUPPORTED_REASON_KEYS]>> = UNSUPPORTED_REASON_KEYS;

/** Longest summary we show without offering the detail dialog. */
export const SUMMARY_LIMIT = 90;
