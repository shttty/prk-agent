import type { WireError } from "../../gateway/wire/create-error.ts";
import type { AgentSession } from "@earendil-works/pi-coding-agent";
import { DEFAULT_SESSION_OPTIONS, type SessionOptions } from "../../config/session/session-options.ts";
import { latestAssistantFailure } from "./assistant-history/find-latest-assistant-failure.ts";
import { firstLine } from "./details/read-first-line.ts";

/** Original-TUI-level user error, enriched only when its transport text is otherwise useless. */
export function summarizeSessionFailure(session: Pick<AgentSession, "messages">, fallback: string, after = 0, options: SessionOptions = DEFAULT_SESSION_OPTIONS): Pick<WireError, "code" | "message" | "details"> {
  const message = latestAssistantFailure(session, after, options);
  const fallbackLine = firstLine(fallback);
  const error = message ? (message.errorMessage?.trim() || fallbackLine).replace(/\s+/g, " ") : fallbackLine;
  const cause = error || { reason: "unknown-error" as const };
  const detail = error || "Unknown error";
  if (!message) return { code: "EXECUTION_FAILED", message: `Execution failed: ${detail}`, details: { reason: "execution", cause } };
  const diagnostic = message.diagnostics?.find((entry) => entry.type === "provider_transport_failure");
  const genericTransportError = /^(?:WebSocket error|fetch failed|network error)$/i.test(error);
  if (diagnostic || genericTransportError) {
    const rawTransport = typeof diagnostic?.details?.configuredTransport === "string"
      ? diagnostic.details.configuredTransport.trim()
      : genericTransportError && /^WebSocket/i.test(error) ? "websocket" : "";
    const transport = rawTransport.toLowerCase() === "websocket" ? "WebSocket"
      : rawTransport.toLowerCase() === "sse" ? "SSE"
      : rawTransport.toLowerCase() === "http" ? "HTTP"
      : rawTransport;
    const rawPhase = typeof diagnostic?.details?.phase === "string" ? diagnostic.details.phase.trim() : "";
    const phase = rawPhase === "connect" || rawPhase === "open" || rawPhase === "send" || rawPhase === "receive"
      ? rawPhase : rawPhase ? "other" : "";
    const prefix = phase ? `model-connection-${phase}` as const : "model-connection";
    const context = [transport, rawPhase].filter(Boolean).join(" ");
    return { code: "MODEL_CONNECTION_FAILED", message: `Model connection failed${context ? ` (${context})` : ""}: ${detail}`,
      details: { reason: transport ? `${prefix}-transport` : prefix, cause, transport, phase: rawPhase } };
  }
  return { code: "MODEL_REQUEST_FAILED", message: `Model request failed: ${detail}`, details: { reason: "model-request", cause } };
}
