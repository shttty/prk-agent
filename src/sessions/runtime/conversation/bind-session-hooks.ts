import { getCurrentTools } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { toolEnabled } from "../capabilities/is-tool-enabled.ts";
import { renderNativeTools } from "../prompt/native-tools/render.ts";
import { renderExecutionTarget } from "../prompt/execution-target/render.ts";
import { renderReplyImages } from "../prompt/reply-images/render.ts";
import { renderVisualBlocks } from "../prompt/visual-blocks/render.ts";
import { renderSkills } from "../prompt/skills/render.ts";
import type { ConversationContext, RuntimeContext } from "../runtime-state.ts";
import { workspaceFileName } from "../../../codemode/kernel-protocol/workspace-file.ts";
import { authorizedWorkspaceFile } from "../kernel/authorize-workspace-file.ts";
import { toolDeclarations } from "../tools/project-declarations.ts";
import { readNativeSettings } from "../../history/read-native-settings.ts";
import { selectedSpeed } from "../../session-settings/selected-speed.ts";
import { SERVICE_TIERS } from "../../session-settings/speed-level.ts";
import { supportsSpeed } from "../../session-settings/supports-speed.ts";

export function bindSessionHooks(ctx: RuntimeContext, conversation: ConversationContext, pi: ExtensionAPI): void {
  const executionTarget = renderExecutionTarget(conversation.target);
  pi.on("message_end", ({ message }) => {
    if (!conversation.discardPartial || message.role !== "assistant") return;
    conversation.discardPartial = false;
    if (message.stopReason === "aborted") return { message: { ...message, content: [] } };
  });
  pi.on("turn_end", (event) => conversation.host?.preparePeerSteering(event));
  pi.on("context", () => { conversation.host?.confirmPeerStart(); });
  pi.on("before_provider_request", ({ payload }, { model }) => {
    if (!model || !supportsSpeed(model) || !payload || typeof payload !== "object" || !("model" in payload) || payload.model !== model.id) return;
    const settings = readNativeSettings(ctx.sessionManager, ctx.dependencies.limits);
    const tier = SERVICE_TIERS[selectedSpeed(settings, `${model.provider}/${model.id}`, ctx.dependencies.defaultSpeed?.() ?? ctx.sessionOptions.defaultSpeed)];
    if (tier) return { ...payload, service_tier: tier };
  });
  pi.on("tool_call", (event) => {
    const file = workspaceFileName(event.toolName);
    const allowed = file ? event.parentToolCallId && event.parentToolCallId === authorizedWorkspaceFile(ctx, file)?.parentToolCallId
      : toolEnabled(ctx, event.toolName);
    if (!allowed) {
      return { block: true, reason: `${file ?? event.toolName} is disabled in this session.` };
    }
  });
  // Public per-request projection keeps PRK instructions current even between two calls in one run.
  pi.on("context_with_system", (event) => {
    const nativeTools = renderNativeTools(ctx);
    const session = ctx.callbackSession;
    const skills = session?.resourceLoader.getSkills().skills ?? [];
    const canRead = session?.getCallableToolNames().includes("skill_read") && toolEnabled(ctx, "skill_read");
    const declared = canRead ? getCurrentTools(event.messages).map(({ name }) => name) : [];
    // Pi applies prepareLoadout's hidden declarations after context_with_system.
    const direct = canRead && ctx.toolMode === "direct" ? toolDeclarations(ctx) : undefined;
    const skillPrompt = renderSkills(skills, canRead ? {
      mode: ctx.toolMode,
      declared: direct ? declared.filter((name) => direct.declared.includes(name)) : declared,
      skillReadHidden: direct?.hidden.some(({ name }) => name === "skill_read"),
    } : undefined);
    const project = conversation.projectSection;
    return { messages: event.messages.map((message) => message.role !== "system" ? message : {
      ...message,
      sections: {
        ...message.sections,
        ...(project === undefined ? {} : { project }),
        execution_target: executionTarget,
        reply_images: renderReplyImages(),
        visual_blocks: renderVisualBlocks(),
        native_tools: nativeTools ? `<native_tools>\n${nativeTools}\n</native_tools>` : null,
        skills: skillPrompt ? `<skills>\n${skillPrompt}\n</skills>` : null,
      },
    }) };
  });
}
