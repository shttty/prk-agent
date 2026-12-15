/**
 * Commands the Web composer handles itself: submitting one opens a settings page instead of reaching the session,
 * so nothing is sent, written to the transcript or woken. The catalog's own builtin of the same name is replaced.
 */
export const SETTINGS_COMMANDS = [
  {
    name: "login",
    section: "provider-auth",
    summary: "composer.login.summary",
    help: { usage: ["/login"], body: ["composer.login.body"], notes: ["composer.login.note"] },
  },
  {
    name: "logout",
    section: "provider-auth",
    summary: "composer.logout.summary",
    help: { usage: ["/logout"], body: ["composer.logout.body"], notes: ["composer.logout.note"] },
  },
] as const;
