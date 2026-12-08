import type { CommandHelp } from "../composer-types.ts";

/**
 * Commands the Web composer handles itself: submitting one opens a settings page instead of reaching the session,
 * so nothing is sent, written to the transcript or woken. The catalog's own builtin of the same name is replaced.
 */
export const SETTINGS_COMMANDS: readonly { name: string; section: string; summary: string; help: CommandHelp }[] = [
  {
    name: "login",
    section: "provider-auth",
    summary: "打开设置 → 账号登录，用 OAuth 或 API Key 登录模型供应商。",
    help: { usage: ["/login"], body: ["打开设置里的账号登录页，选供应商后按页面提示完成登录。"], notes: ["不会发给会话，也不写进对话记录。"] },
  },
  {
    name: "logout",
    section: "provider-auth",
    summary: "打开设置 → 账号登录，移除已保存的供应商凭据。",
    help: { usage: ["/logout"], body: ["打开设置里的账号登录页，在已登录的供应商上退出。"], notes: ["只移除已保存的凭据，不影响环境变量和 models.json。"] },
  },
];
