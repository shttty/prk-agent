import { isCellMode } from "../../kernel/kernel-options.ts";
import type { KernelExecutionSettings } from "./kernel-options.ts";

export function isKernelExecutionSettings(value: unknown): value is KernelExecutionSettings {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const fields = value as Record<string, unknown>;
  return Object.keys(fields).length === 2 && Object.hasOwn(fields, "asyncExecution") && Object.hasOwn(fields, "defaultCellMode")
    && typeof fields.asyncExecution === "boolean" && isCellMode(fields.defaultCellMode);
}
