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
  // Pi diffs these sections against the transcript: the head is fixed when the session starts and later changes are appended as update messages.
  pi.on("before_agent_start", ({ systemPromptOptions: options }) => {
    const nativeTools = renderNativeTools(ctx);
    const session = ctx.callbackSession;
    const skills = session?.resourceLoader.getSkills().skills ?? [];
    const canRead = session?.getCallableToolNames().includes("skill_read") && toolEnabled(ctx, "skill_read");
    const direct = canRead && ctx.toolMode === "direct" ? toolDeclarations(ctx) : undefined;
    const skillPrompt = renderSkills(skills, canRead ? {
      mode: ctx.toolMode,
      declared: direct ? options.selectedTools.filter((name) => direct.declared.includes(name)) : options.selectedTools,
      skillReadHidden: direct?.hidden.some(({ name }) => name === "skill_read"),
    } : undefined);
    const project = conversation.projectSection;
    const { sections } = options;
    if (project !== undefined) sections.project = project;
    sections.execution_target = executionTarget;
    sections.reply_images = renderReplyImages();
    sections.visual_blocks = renderVisualBlocks();
    if (nativeTools) sections.native_tools = nativeTools;
    if (skillPrompt) sections.skills = skillPrompt;
    // PRK renders the skills section itself; Pi's own would repeat it.
    options.skills = [];
  });
}
