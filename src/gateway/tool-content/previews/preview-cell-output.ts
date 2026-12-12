import { kernelDisplayText } from "../../../../shared/kernel-output.ts";
import { object } from "../../wire/is-record.ts";
import type { Options, ToolContentPreview } from "../content-types.ts";
import { contentText } from "./content-text.ts";
import { limitPreview } from "./limit-preview.ts";

/** The descriptor keeps the original prefix for copying. Strip only on the complete result, before bounding. */
export function previewCellOutput(value: unknown, descriptor: ToolContentPreview, options: Options) {
  if (!object(value) || !object(value.details) || !value.details.kernelFooter) return descriptor.preview;
  const finished = value.customType === "kernel-event" && value.details.kind === "finished";
  const text = contentText(finished && Array.isArray(value.content) ? value.content.slice(1) : value);
  const display = kernelDisplayText(text, value.details.kernelFooter, finished ? "compactBody" : "rawBody");
  if (display === undefined) return descriptor.preview;
  const failure = value.details.outcome === "error";
  return limitPreview((failure ? display.trimEnd() : display).split("\n"), options, failure);
}
