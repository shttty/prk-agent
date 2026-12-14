import type { ExtensionFactory, SessionManager } from "@earendil-works/pi-coding-agent";
import type { ShakeDefaults } from "./command/shake-types.ts";
import { shake } from "./command/apply-shake.ts";
import { SHAKE_PLUGIN_NAME } from "./plugin-identity.ts";
import { registerEntryRead } from "./register-entry-read.ts";

export function assembleShakePlugin(sessionManager: SessionManager, options: () => ShakeDefaults, enabled: () => boolean): ExtensionFactory {
  return (pi) => {
    registerEntryRead(pi);
    pi.registerCommand(SHAKE_PLUGIN_NAME, {
      description: "Replace older large context with placeholders: /shake [images|thinking] [keep=N] [block=N].",
      handler: async (input, ctx) => {
        if (!enabled()) {
          ctx.ui.notify("shake 插件已关闭。", "error");
          return;
        }
        if (!ctx.isIdle()) {
          ctx.ui.notify("会话忙，等空闲后再 shake。", "warning");
          return;
        }
        ctx.ui.notify(shake(sessionManager, input, options(), ctx.model), "info");
      },
    });
  };
}
