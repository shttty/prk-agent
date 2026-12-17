import { runAgentLoop } from "@earendil-works/pi-agent-core";
import { convertToLlm } from "@earendil-works/pi-coding-agent";
import type { ReviewRunOptions, RunningReview } from "./review-run-types.ts";

/** Runs a one-off side review over the public finalized snapshot without polluting prompt caches or stateful warm sessions. */
export function runReviewLoop(options: ReviewRunOptions): RunningReview | undefined {
  const { session, modelRuntime, label, sessionId, prompt, tools, parentSignal, onComplete, onFinally } = options;
  const model = session.model;
  if (!model || parentSignal?.aborted) return undefined;
  // Public finalized snapshot, including native system/tool changes and compaction. Never rebuild history.
  const messages = structuredClone(options.messages ?? session.messages);
  const controller = new AbortController();
  const onParentAbort = () => controller.abort();
  parentSignal?.addEventListener("abort", onParentAbort, { once: true });
  const completion = runAgentLoop([
    { role: "user", content: prompt, timestamp: Date.now() },
  ], { messages, tools: [...tools] }, {
    model,
    convertToLlm,
    sessionId: session.sessionManager.getSessionId(),
    cacheRetention: "none",
    ...(session.thinkingLevel === "off" ? {} : { reasoning: session.thinkingLevel }),
  }, (reviewEvent) => {
    if (reviewEvent.type === "message_end" && reviewEvent.message.role === "assistant" && reviewEvent.message.stopReason === "error") {
      console.error(`[${new Date().toISOString()}] ${label} failed for ${sessionId}: ${reviewEvent.message.errorMessage ?? "Model request failed."}`);
    }
  }, controller.signal, (selected, context, streamOptions) => modelRuntime.streamSimple(selected, context, streamOptions))
    .then(async () => { await onComplete?.(); })
    .catch((error: unknown) => {
      if (!controller.signal.aborted) console.error(`[${new Date().toISOString()}] ${label} failed for ${sessionId}:`, error);
    })
    .finally(() => {
      parentSignal?.removeEventListener("abort", onParentAbort);
      onFinally?.();
    });
  return { controller, completion };
}
