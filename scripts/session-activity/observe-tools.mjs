import { isAbsolute, normalize, resolve } from "node:path";
import { findMultiFileRounds } from "./find-multi-file-rounds.mjs";

const LIMIT_MS = 10_000;

export function observeTools(file, sessionId, main) {
  const tools = new Map();
  const tree = new Map();
  const writeHeads = new Set();
  const longOperations = [];
  const sessionFragment = `#${new URLSearchParams({ sessionId })}`;
  let callsWithDuration = 0, incompleteNestedResults = 0;

  function note(entry, line, countActivity, cwd) {
    let state = tree.get(entry.parentId);
    const message = entry.type === "message" ? entry.message : undefined;
    const locate = () => ({ entryId: entry.id, line, timestamp: entry.timestamp });
    if (message?.role === "user") {
      state = main ? { turn: locate() } : undefined;
    } else if (message?.role === "assistant") {
      const calls = new Map();
      if (countActivity) for (const part of message.content) {
        if (part.type !== "toolCall") continue;
        count(part.name);
        calls.set(part.id, { name: part.name, entry: main ? locate() : undefined, path: main ? filePath(part.name, part.arguments, cwd) : undefined });
      }
      state = { turn: state?.turn, lastWrite: state?.lastWrite, calls };
    } else if (countActivity && message?.role === "toolResult") {
      const call = state?.calls?.get(message.toolCallId);
      if (call && call.name === message.toolName) state = result(state, message, call, locate(), cwd);
    }
    if (state) tree.set(entry.id, state);
  }

  function result(state, message, call, entry, cwd) {
    const toolCallId = message.toolCallId;
    if (main) {
      const loc = { tool: call.name, toolCallId, call: call.entry, result: entry };
      const ended = duration(message.durationMs, loc);
      if (ended && !call.hasDuration) { call.hasDuration = true; callsWithDuration++; }
      if (message.isError === false && call.path) state = wrote(state, call.path, loc);
      if (message.nestedCalls?.complete === false) incompleteNestedResults++;
    }
    for (const nested of message.nestedCalls?.calls ?? []) {
      count(nested.name);
      if (!main) continue;
      const loc = { tool: nested.name, toolCallId: nested.id, parentToolCallId: toolCallId, call: call.entry, result: entry };
      if (duration(nested.durationMs, loc)) callsWithDuration++;
      const path = filePath(nested.name, nested.arguments, cwd);
      if (path && nested.status === "ok") state = wrote(state, path, loc);
    }
    return state;
  }

  function count(name) { tools.set(name, (tools.get(name) ?? 0) + 1); }

  function duration(value, loc) {
    if (!Number.isFinite(value) || value < 0) return false;
    if (value > LIMIT_MS) longOperations.push({ sessionId, sessionFragment, file, ...loc, durationMs: value });
    return true;
  }

  function wrote(state, path, loc) {
    const previous = state.lastWrite;
    const lastWrite = { path, loc, previous, turn: state.turn };
    writeHeads.delete(previous);
    writeHeads.add(lastWrite);
    return { ...state, lastWrite };
  }

  function results() {
    const missingDurationCalls = main ? [...tools.values()].reduce((total, count) => total + count, 0) - callsWithDuration : 0;
    const scope = { sessionId, sessionFragment, file };
    return { tools, longOperations, multiFileRounds: findMultiFileRounds(writeHeads, scope), missingDurationCalls, incompleteNestedResults };
  }
  return { note, results };
}

function filePath(name, args, cwd) {
  if ((name !== "edit" && name !== "write") || typeof args?.path !== "string" || !args.path) return undefined;
  return !isAbsolute(args.path) && typeof cwd === "string" && isAbsolute(cwd) ? resolve(cwd, args.path) : normalize(args.path);
}
