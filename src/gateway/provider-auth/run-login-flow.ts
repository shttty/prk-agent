import { randomUUID } from "node:crypto";
import type { AuthEvent, AuthInteraction, AuthPrompt } from "@earendil-works/pi-ai";
import { CredentialSynchronizationError } from "@earendil-works/pi-coding-agent";
import type { HostContext } from "../host/host-state.ts";
import type { LoginFlowRecord } from "./auth-state.ts";
import type { ProviderAuthEvent, ProviderAuthPrompt } from "./auth-types.ts";
import { CATALOG_REFRESH_TIMEOUT_MS, MAX_EVENTS_PER_FLOW } from "./auth-constants.ts";
import { pruneFlows } from "./prune-flows.ts";
import { publishCollectionEvent } from "../collection-events/publish-collection-event.ts";

function wakeWaiters(flow: LoginFlowRecord): void {
  for (const wake of flow.waiters) wake();
}

function projectEvent(seq: number, event: AuthEvent): ProviderAuthEvent {
  if (event.type === "auth_url") {
    return { seq, type: "auth_url", url: event.url, ...(event.instructions === undefined ? {} : { instructions: event.instructions }) };
  }
  if (event.type === "device_code") {
    return {
      seq,
      type: "device_code",
      userCode: event.userCode,
      verificationUri: event.verificationUri,
      ...(event.openBrowserOnConfirm === undefined ? {} : { openBrowserOnConfirm: event.openBrowserOnConfirm }),
      ...(event.copyCodeOnConfirm === undefined ? {} : { copyCodeOnConfirm: event.copyCodeOnConfirm }),
      ...(event.intervalSeconds === undefined ? {} : { intervalSeconds: event.intervalSeconds }),
      ...(event.expiresInSeconds === undefined ? {} : { expiresInSeconds: event.expiresInSeconds }),
    };
  }
  if (event.type === "info") {
    const links = event.links?.map((link) => ({ url: link.url, ...(link.label === undefined ? {} : { label: link.label }) }));
    return { seq, type: "info", message: event.message, ...(links && links.length > 0 ? { links } : {}) };
  }
  return { seq, type: "progress", message: event.message };
}

function projectPrompt(promptId: string, prompt: AuthPrompt): ProviderAuthPrompt {
  if (prompt.type === "select") {
    return {
      promptId,
      type: "select",
      message: prompt.message,
      options: prompt.options.map((option) => ({
        id: option.id,
        label: option.label,
        ...(option.description === undefined ? {} : { description: option.description }),
      })),
    };
  }
  return {
    promptId,
    type: prompt.type,
    message: prompt.message,
    ...(prompt.placeholder === undefined ? {} : { placeholder: prompt.placeholder }),
  };
}

export async function runLoginFlow(ctx: HostContext, flow: LoginFlowRecord): Promise<void> {
  const runtime = await ctx.methods.sharedModelRuntime();
  const settingsManager = ctx.models.providerRuntime?.services.settingsManager;
  const loginOptions = settingsManager ? { getDeviceId: () => settingsManager.getOrCreateDeviceId() } : undefined;

  const interaction: AuthInteraction = {
    signal: flow.controller.signal,
    notify(event) {
      if (flow.finishedAt !== undefined) return;
      const projected = projectEvent(flow.nextSeq++, event);
      if (flow.events.length >= MAX_EVENTS_PER_FLOW) flow.events.shift();
      flow.events.push(projected);
      flow.updatedAt = new Date().toISOString();
      if (projected.type === "auth_url" || projected.type === "device_code" || (projected.type === "info" && projected.links?.length)) {
        wakeWaiters(flow);
      }
    },
    prompt(prompt) {
      if (flow.finishedAt !== undefined || flow.controller.signal.aborted) {
        return Promise.reject(new Error("Login cancelled"));
      }
      if (prompt.signal?.aborted) {
        return Promise.reject(new Error("Prompt cancelled"));
      }
      if (flow.pendingPrompt) {
        flow.pendingPrompt.cleanup();
        flow.pendingPrompt.reject(new Error("Prompt superseded"));
        flow.pendingPrompt = null;
      }
      const promptId = randomUUID();
      return new Promise<string>((resolve, reject) => {
        let settled = false;
        const onFlowAbort = () => finish(() => reject(new Error("Login cancelled")));
        const onPromptAbort = () => finish(() => reject(new Error("Prompt cancelled")));
        const cleanup = () => {
          flow.controller.signal.removeEventListener("abort", onFlowAbort);
          prompt.signal?.removeEventListener("abort", onPromptAbort);
        };
        const finish = (cb: () => void) => {
          if (settled) return;
          settled = true;
          cleanup();
          if (flow.pendingPrompt?.promptId === promptId) {
            flow.pendingPrompt = null;
            if (flow.status === "waiting_input" && flow.finishedAt === undefined) {
              flow.status = "running";
              flow.updatedAt = new Date().toISOString();
            }
          }
          cb();
          wakeWaiters(flow);
        };
        flow.controller.signal.addEventListener("abort", onFlowAbort, { once: true });
        prompt.signal?.addEventListener("abort", onPromptAbort, { once: true });
        flow.pendingPrompt = {
          promptId,
          prompt: projectPrompt(promptId, prompt),
          resolve: (value) => finish(() => resolve(value)),
          reject: (error) => finish(() => reject(error)),
          cleanup,
        };
        flow.status = "waiting_input";
        flow.updatedAt = new Date().toISOString();
        wakeWaiters(flow);
      });
    },
  };

  try {
    await runtime.login(flow.providerId, flow.type, interaction, loginOptions);
    if (!flow.controller.signal.aborted && flow.finishedAt === undefined) {
      try {
        const refreshSignal = AbortSignal.any([flow.controller.signal, AbortSignal.timeout(CATALOG_REFRESH_TIMEOUT_MS)]);
        const refreshed = await runtime.refresh({ allowNetwork: true, providers: [flow.providerId], signal: refreshSignal });
        const refreshError = refreshed.errors.get(flow.providerId);
        if (refreshError) flow.catalogWarning = refreshError.message;
      } catch (error) {
        if (!flow.controller.signal.aborted) {
          flow.catalogWarning = error instanceof Error ? error.message : String(error);
        }
      }
      const now = new Date();
      flow.status = "succeeded";
      flow.finishedAt = now.toISOString();
      flow.updatedAt = flow.finishedAt;
      flow.finishedMs = now.getTime();
      publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: flow.finishedAt, details: {} });
    }
  } catch (error) {
    if (error instanceof CredentialSynchronizationError) {
      publishCollectionEvent(ctx, { type: "model_catalog_changed", timestamp: new Date().toISOString(), details: {} });
    }
    if (flow.finishedAt === undefined) {
      const now = new Date();
      const message = error instanceof Error ? error.message : String(error);
      if (flow.cancelled || message === "Login cancelled") {
        flow.status = "cancelled";
      } else if (flow.timedOut) {
        flow.status = "failed";
        flow.error = "Login timed out.";
      } else if (error instanceof CredentialSynchronizationError) {
        flow.status = "failed";
        flow.error = `Logged in to ${flow.providerName}, but local model state could not be synchronized: ${message}`;
      } else {
        flow.status = "failed";
        flow.error = message || "Login failed.";
      }
      flow.finishedAt = now.toISOString();
      flow.updatedAt = flow.finishedAt;
      flow.finishedMs = now.getTime();
    }
  } finally {
    if (flow.timer) {
      clearTimeout(flow.timer);
      flow.timer = undefined;
    }
    if (flow.pendingPrompt) {
      const pending = flow.pendingPrompt;
      flow.pendingPrompt = null;
      pending.cleanup();
      pending.reject(new Error("Login finished"));
    }
    if (ctx.providerAuth.activeByProvider.get(flow.providerId) === flow.loginId) {
      ctx.providerAuth.activeByProvider.delete(flow.providerId);
    }
    wakeWaiters(flow);
    pruneFlows(ctx.providerAuth);
  }
}
