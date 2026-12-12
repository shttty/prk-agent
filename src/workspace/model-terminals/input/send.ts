import { WireError } from "../../../gateway/wire/create-error.ts";
import { open } from "../lifecycle/open.ts";
import { close } from "../lifecycle/close.ts";
import { result } from "../output/format-result.ts";
import { withSshGuidance } from "../output/with-ssh-guidance.ts";
import { begin } from "../commands/begin-command.ts";
import { resetQuiet } from "../notifications/reset-quiet.ts";
import { hardTimeout } from "../timing/hard-timeout.ts";
import { foreground } from "../waiting/foreground.ts";
import { checkSignal } from "../waiting/check-signal.ts";
import type { TerminalResult } from "../model-terminals-types.ts";
import type { TerminalSend } from "../model-terminals-types.ts";
import type { ModelTerminalsContext } from "../terminal-state.ts";
import { textBytes } from "./encode-text-bytes.ts";

export async function send(ctx: ModelTerminalsContext, input: TerminalSend, signal?: AbortSignal): Promise<TerminalResult> {
      const seconds = input.timeout_s;
      if (seconds !== undefined && (!Number.isFinite(seconds) || seconds < 0 || seconds * 1000 > 2_147_483_647)) {
        throw new WireError("INVALID_REQUEST", "timeout_s must be between 0 and 2147483.647 seconds.");
      }
      const timeoutMs = seconds === undefined ? ctx.options.timeoutMs : Math.round(seconds * 1000);
      checkSignal(signal);
      const name = input.name ?? "main";
      const previous = ctx.terminals.list(ctx.sessionId).terminals.find((candidate) => candidate.name === name);
      if (input.restart) await close(ctx, name);
      const entry = await open(ctx, name, false, input.restart && previous && previous.owner !== "model" ? "human" : undefined);
      checkSignal(signal);
      if (input.restart && input.text === "") return result(ctx, entry);
      if (entry.integration === "unavailable") {
        if (timeoutMs > 0) throw new WireError("UNAVAILABLE", "Hard timeout requires command-level shell tracking; no input was sent.");
        const bytes = textBytes(input.text, entry.terminal.modes.bracketedPasteMode, false);
        ctx.terminals.input(ctx.sessionId, name, bytes, { source: "model", generation: entry.generation });
        await entry.parsed;
        return result(ctx, entry);
      }
      let command = entry.current;
      const atPrompt = !command || command.status !== "running";
      const bytes = textBytes(input.text, entry.terminal.modes.bracketedPasteMode, atPrompt);
      // Synchronous PTY admission must succeed before tracking a command or arming its timeout.
      ctx.terminals.input(ctx.sessionId, name, bytes, { source: "model", generation: entry.generation });
      if (atPrompt) {
        if (!input.text.trim()) {
          if (!entry.quietNotify && entry.current) clearTimeout(entry.current.quietTimer);
          return result(ctx, entry);
        }
        command = begin(ctx, entry, input.text, true);
        hardTimeout(ctx, entry, command, timeoutMs);
      }
      resetQuiet(ctx, entry);
      await foreground(ctx, entry, command, signal);
      await ctx.restartTasks.get(name);
      return withSshGuidance(result(ctx, entry, command), entry.owner);
    }
