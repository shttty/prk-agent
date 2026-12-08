import { Value } from "typebox/value";
import { runnerEvent, type RunnerEvent } from "./event-schema.ts";

// Includes Python pre-releases and local builds (which may end in '+').
const runtimeVersion = /^[0-9]+\.[0-9]+\.[0-9]+(?:(?:a|b|rc)[0-9]+)?(?:[+-][A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*|\+)?$/u;

export function parseRunnerEvent(value: unknown): RunnerEvent {
  if (!Value.Check(runnerEvent, value)
    || (value.kind === "ready" && !runtimeVersion.test(value.version))
    || (value.kind === "rejected" && value.reason !== undefined && value.reason.length > 2048)) {
    throw new Error("Invalid kernel event.");
  }
  return value;
}
