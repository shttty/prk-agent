import { kernelDisplayText } from "../../../../shared/kernel-output.ts";
import { kernelResults, type KernelResult } from "../../../../shared/kernel-results.ts";
import { object } from "../../wire/is-record.ts";
import type { Options, ToolContentPreview } from "../content-types.ts";
import { contentText } from "./content-text.ts";
import { limitPreview } from "./limit-preview.ts";

/** The descriptor keeps the original prefix for copying. Strip only on the complete result, before bounding. */
export function previewCellOutput(value: unknown, descriptor: ToolContentPreview, options: Options): {
  text: string; results?: KernelResult[];
} {
  const fallback = { text: descriptor.preview };
  if (!object(value) || !object(value.details) || (!value.details.kernelFooter && !value.details.kernelResults)) return fallback;
  const finished = value.customType === "kernel-event" && value.details.kind === "finished";
  const text = contentText(finished && Array.isArray(value.content) ? value.content.slice(1) : value);
  const display = value.details.kernelFooter
    ? kernelDisplayText(text, value.details.kernelFooter, finished ? "compactBody" : "rawBody") : text;
  if (display === undefined) return fallback;
  const failure = value.details.outcome === "error";
  const prefix = limitPreview((failure ? display.trimEnd() : display).split("\n"), options, failure);
  const results = failure ? undefined : kernelResults(display, value.details.kernelResults, prefix.length);
  if (!results || Buffer.byteLength(JSON.stringify(results)) > Math.min(2048, options.maxBytes - Buffer.byteLength(prefix))) {
    return { text: prefix };
  }
  return { text: prefix, results };
}
