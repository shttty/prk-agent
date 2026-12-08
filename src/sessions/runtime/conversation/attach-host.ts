import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { bindHostedExtensions } from "../../host/bind-extensions.ts";
import { createSessionHost } from "../../host/assemble-host.ts";
import { createHostedExtensionUI } from "../../extension-ui/assemble-extension-ui.ts";
import { createMemoryReview } from "../../memory-review/assemble-memory-review.ts";
import { createLearningReview } from "../../learning-review/assemble-learning-review.ts";
import { MEMORY_PLUGIN_GROUP } from "../../../plugins/memory/plugin-identity.ts";
import { MEMORY_TOOL_NAME } from "../../../plugins/memory/tool-metadata.ts";
import { SKILL_TOOLS_PLUGIN_GROUP } from "../../../plugins/skill-tools/plugin-identity.ts";
import { TOOL_LIBRARY_PLUGIN_GROUP } from "../../../plugins/tool-library/plugin-identity.ts";
import { readDerivedSession } from "../../derivation/read-derived-session.ts";
import { capabilityEnabled } from "../capabilities/is-capability-enabled.ts";
import { applyToolLoadout } from "../tools/apply-loadout.ts";
import { actualCapabilityCatalog } from "../capabilities/get-actual-catalog.ts";
import type { RuntimeContext } from "../runtime-state.ts";
import type { ConversationContext } from "../runtime-state.ts";
import { disposeConversation } from "../lifecycle/dispose-conversation.ts";
import type { RuntimeConversation } from "../runtime-types.ts";
import { registrationFileVersions } from "../resources/registration/read-file-versions.ts";

export async function attachHost(ctx: RuntimeContext, conversation: ConversationContext, session: AgentSession): Promise<RuntimeConversation> {
  const extensionUi = await createHostedExtensionUI(session, ctx.dependencies.agentDir);
  ctx.hostedUi = extensionUi;
  const project = ctx.dependencies.projectId?.();
  const review = reviewSettings(ctx);
  if (ctx.memoryStore && ctx.memoryOptions.review && review?.enabled) {
    ctx.memoryReview = createMemoryReview(
      session,
      ctx.dependencies.modelRuntime,
      ctx.memoryStore,
      { sessionId: ctx.sessionManager.getSessionId(), instance: ctx.target.id, ...(project === undefined ? {} : { project }) },
      review,
      () => capabilityEnabled(ctx, `tool:${MEMORY_TOOL_NAME}`, MEMORY_PLUGIN_GROUP),
    );
  }
  if (ctx.learningOptions.review && (ctx.dependencies.skillLibrary || ctx.dependencies.toolLibrary)) {
    ctx.learningReview = createLearningReview(
      session,
      ctx.dependencies.modelRuntime,
      { skillLibrary: ctx.dependencies.skillLibrary, toolLibrary: ctx.dependencies.toolLibrary },
      {
        sessionId: ctx.sessionManager.getSessionId(),
        instance: ctx.target.id,
        ...(project === undefined ? {} : { project }),
        derived: readDerivedSession(ctx.sessionManager, ctx.dependencies.sessions?.schemas) !== undefined,
      },
      {
        skillEnabled: () => Boolean(ctx.dependencies.skillLibrary) && ctx.learningOptions.autoSkills && capabilityEnabled(ctx, "tool:skill_manage", SKILL_TOOLS_PLUGIN_GROUP),
        skillReadEnabled: () => Boolean(ctx.dependencies.skillLibrary) && capabilityEnabled(ctx, "tool:skill_read", SKILL_TOOLS_PLUGIN_GROUP),
        toolEnabled: () => Boolean(ctx.dependencies.toolLibrary) && ctx.learningOptions.autoTools && ctx.python.getSnapshot().language === "python"
          && capabilityEnabled(ctx, "tool:prk_library_save", TOOL_LIBRARY_PLUGIN_GROUP) && capabilityEnabled(ctx, "group:tools:library"),
        skills: () => ctx.callbackSession?.resourceLoader.getSkills().skills ?? [],
        reservedToolNames: () => ctx.helpers.map((helper) => helper.name),
      },
      {
        toolCalls: ctx.learningOptions.reviewToolCalls,
        reviewOnResult: ctx.learningOptions.reviewOnResult,
        detachedSignal: ctx.dependencies.detachedReviewSignal,
      },
    );
  }
  conversation.host = createSessionHost({
    session,
    extensionUi,
    extensionHandlers: conversation.extensionHandlers,
    sessionOptions: ctx.dependencies.sessionOptions,
    kernel: ctx.python,
    terminals: ctx.modelTerminals,
    activeChildren: ctx.dependencies.activeChildren,
    promptCapture: ctx.promptCapture,
    dispose: disposeConversation.bind(undefined, ctx, conversation),
    ...(ctx.dependencies.onSessionIdle ? { onSessionIdle: ctx.dependencies.onSessionIdle } : {}),
    ...(ctx.dependencies.onOperationCompletion ? { onOperationCompletion: ctx.dependencies.onOperationCompletion } : {}),
  });
  await bindHostedExtensions(session, conversation.host, extensionUi);
  ctx.registrationFiles = registrationFileVersions(ctx);
  applyToolLoadout(ctx, session);
  ctx.dependencies.onCapabilityCatalog?.(actualCapabilityCatalog(ctx));
  if (conversation.persisted.toolMode === undefined) ctx.sessionManager.appendCustomEntry("gateway-native-session-state", { version: 1, toolMode: ctx.toolMode });
  if (conversation.persisted.delegation === undefined) ctx.sessionManager.appendCustomEntry("gateway-native-session-state", { version: 1, delegation: ctx.delegation });
  return { session, host: conversation.host, extensionUi, loadedProject: conversation.loadedProject };
}

// A misconfigured store disables review with memory itself; the store already logged why.
function reviewSettings(ctx: RuntimeContext) {
  try { return ctx.memoryStore?.settings().review; } catch { return undefined; }
}
