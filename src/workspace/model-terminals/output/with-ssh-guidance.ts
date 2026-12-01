import type { ModelTerminal, TerminalResult } from "../model-terminals-types.ts";
import { isPlainSshLogin } from "./is-plain-ssh-login.ts";

const guidance = "Plain ssh keeps running and its remote commands are untracked; use prk_ssh <same args> for Linux hosts (plain ssh is for hosts without bash).";

export function withSshGuidance(result: TerminalResult, owner: ModelTerminal["owner"] | undefined): TerminalResult {
  if (owner !== "model" || result.status !== "running" || !isPlainSshLogin(result.command)) return result;
  return { ...result, note: result.note ? `${result.note} ${guidance}` : guidance };
}
