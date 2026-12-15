import type { ExtensionFactory, SessionManager } from "@earendil-works/pi-coding-agent";
import type { HostedExtensionUI } from "../../sessions/extension-ui/ui-types.ts";
import { WireError } from "../../gateway/wire/create-error.ts";
import type { ShakeDefaults } from "./command/shake-types.ts";
import { shake } from "./command/apply-shake.ts";
import { SHAKE_PLUGIN_NAME } from "./plugin-identity.ts";
import { registerEntryRead } from "./register-entry-read.ts";

export function assembleShakePlugin(sessionManager: SessionManager, options: () => ShakeDefaults, enabled: () => boolean, ui: () => HostedExtensionUI | undefined): ExtensionFactory {
  return (pi) => {
    registerEntryRead(pi);
    pi.registerCommand(SHAKE_PLUGIN_NAME, {
      description: "Replace older large context with placeholders: /shake [images|thinking] [keep=N] [block=N].",
      handler: async (input, ctx) => {
        const host = ui();
        if (!host) throw new Error("Shake requires a hosted session UI.");
        if (!enabled()) {
          host.notice({ code: "UNAVAILABLE", message: "Shake is disabled.", details: { reason: "shake-disabled" } }, "error");
          return;
        }
        if (!ctx.isIdle()) {
          host.notice({ code: "BUSY", message: "Run shake when the session is idle.", details: { reason: "shake-busy" } }, "warning");
          return;
        }
        try {
          host.notice(shake(sessionManager, input, options(), ctx.model), "info");
        } catch (error) {
          if (!(error instanceof WireError)) throw error;
          host.notice({ code: error.code, message: error.message, details: error.details }, "error");
        }
      },
    });
  };
}
