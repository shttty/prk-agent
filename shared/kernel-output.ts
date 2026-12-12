import type { KernelResult } from "./kernel-results.ts";
export const KERNEL_FAILURE_LINES = 5;
export interface KernelOutputDetails {
  rawOutput?: string;
  kernelFooter?: KernelFooter;
  kernelResults?: KernelResult[];
}
type KernelFooter = {
  rawBody: number;
  compactBody: number;
  variables: number;
  notices: number;
  metadata: number;
};

/** The two bodies can differ (ANSI, compaction), but the formatter appends the exact same suffix. */
export function kernelDisplayText(text: string, footer: unknown, source: "rawBody" | "compactBody") {
  if (!footer || typeof footer !== "object") return undefined;
  const bounds = footer as Partial<KernelFooter>;
  const body = bounds[source];
  const { variables, notices, metadata } = bounds;
  if (!lengthOfPart(body) || !lengthOfPart(variables) || !lengthOfPart(notices) || !lengthOfPart(metadata)
    || body + variables + notices + metadata !== text.length) return undefined;
  return text.slice(0, body) + text.slice(body + variables, body + variables + notices);
}

function lengthOfPart(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}
