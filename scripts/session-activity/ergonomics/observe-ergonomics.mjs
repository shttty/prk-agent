import { fileWrites } from "../file-operation-constants.mjs";
import { resolveArgumentPath } from "../resolve-argument-path.mjs";
import { countCellCode } from "./count-cell-code.mjs";

const shadowWarning = /^\[PRK\] `\w+` was overwritten or deleted; the preinstalled function is still `__prk__\.\w+\(\.\.\.\)`\.$|^\[PRK\] `\w+`(?:, `\w+`)+ were overwritten or deleted; the preinstalled functions are still `__prk__\.<name>\(\.\.\.\)`\.$/gm;
const noCallableError = /^(?:[\w.]*(?:Error|Exception):[ \t]*)?No callable Gateway tool\b/gm;
const hashlineError = /\b(?:hashline(?:error|[ :]+(?:error|conflict))|no displayed references|unknown or unread reference|reference hash belongs|(?:anchor|hash).{0,40}(?:mismatch|does not match|not found|ambiguous|stale)|(?:mismatched|stale|ambiguous|invalid) (?:anchor|hash))\b/i;
const validationError = /\b(?:validation failed for tool|invalid arguments for tool|validationerror|(?:argument|parameter|schema) validation(?: failed| error)?|(?:missing|required|invalid|unexpected) (?:required )?(?:argument|parameter)s?\b|unexpected keyword argument|positional argument|must be (?:an? )?(?:object|string|number|integer|boolean|array|dictionar(?:y|ies))|edit requires a nonempty list|edit references must have the form|replace requires op\/|insert where must be|replace range is reversed)\b/i;
const fileTouches = new Set(["read", "grep", ...fileWrites]);

export function observeErgonomics(stats) {
  const roundHeads = new Set();

  function called(state, model, part, thinkingChars) {
    const bucket = stats(model);
    const sample = bucket.thinking.get(part.name) ?? { calls: 0, characters: 0 };
    sample.calls++;
    sample.characters += thinkingChars;
    bucket.thinking.set(part.name, sample);
    const previousSearchRun = state?.searchModel === model ? state.searchRun : 0;
    const searchRun = part.name === "kernel_code" ? countCellCode(part.arguments?.code, bucket, previousSearchRun) : 0;
    return { ...state, searchRun, searchModel: model };
  }

  function result(state, message, call, cwd) {
    const bucket = stats(call.model);
    const text = typeof message.details?.rawOutput === "string" ? message.details.rawOutput :
      (message.content ?? []).filter((part) => part.type === "text").map((part) => part.text).join("\n");
    for (const _ of text.matchAll(shadowWarning)) bucket.shadowedHelperWarnings++;
    for (const _ of text.matchAll(noCallableError)) bucket.noCallableToolErrors++;
    const nested = message.nestedCalls?.calls ?? [];
    const touches = new Map();
    if (call.name === "kernel_code") for (const trace of message.details?.traces ?? []) {
      if (trace.event !== "prk.tool" || (trace.operation !== "read" && trace.operation !== "write")) continue;
      // Trace arguments are bounded Python reprs. A plain, complete string is all we need here.
      const path = /^(["'])([^\\\r\n]+)\1$/.exec(trace.args?.[0])?.[2];
      if (path) touches.set(resolveArgumentPath({ path }, cwd), false);
    }
    const tracedPath = touches.size === 1 ? touches.keys().next().value : undefined;
    let error = state.error;
    for (const operation of nested) {
      const path = resolveArgumentPath(operation.arguments, cwd);
      error = operation.status === "error" ? retry(bucket, error, call.model, operation.name, path, operation.error) : undefined;
      if (call.name === "kernel_code" && path && fileTouches.has(operation.name) && operation.status !== "unfinished") {
        const changed = fileWrites.has(operation.name) && operation.status === "ok";
        touches.set(path, touches.get(path) || changed);
      }
    }
    if (nested.length === 0 || (message.isError && nested.at(-1).status !== "error")) {
      error = message.isError ? retry(bucket, error, call.model, call.name, call.path ?? tracedPath, text) : undefined;
    }
    let lastCell = state.lastCell;
    if (touches.size) {
      const cell = { model: call.model, touches, previous: lastCell };
      roundHeads.delete(lastCell);
      roundHeads.add(cell);
      lastCell = cell;
    }
    return { ...state, error, lastCell };
  }

  function finish() {
    for (const head of roundHeads) {
      const models = new Map();
      for (let cell = head; cell; cell = cell.previous) {
        if (!models.has(cell.model)) models.set(cell.model, new Map());
        const paths = models.get(cell.model);
        for (const [path, changed] of cell.touches) {
          const sample = paths.get(path) ?? { cells: 0, changed: false };
          sample.cells++;
          sample.changed ||= changed;
          paths.set(path, sample);
        }
      }
      for (const [model, paths] of models) {
        const bucket = stats(model);
        for (const sample of paths.values()) if (sample.changed) {
          bucket.editedFileSamples++;
          bucket.kernelRoundTrips += sample.cells;
        }
      }
    }
  }
  return { called, result, finish };
}

function retry(bucket, previous, model, tool, path, text = "") {
  const kind = hashlineError.test(text) ? "hashline" : validationError.test(text) ? "validation" : "other";
  const related = previous?.model === model && (previous.tool === tool || (path && previous.path === path));
  const current = { model, tool, path, kind, retried: Boolean(related), counted: Boolean(related) };
  if (!related) return current;
  if (!previous.retried) bucket.retryStreaks++;
  if (!previous.counted) {
    bucket.retriedErrors[previous.kind]++;
    previous.counted = true;
  }
  bucket.retriedErrors[kind]++;
  return current;
}
