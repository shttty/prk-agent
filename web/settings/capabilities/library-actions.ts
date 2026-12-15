import type { LibraryEntry } from "./capability-types.ts";

export const statusLabels = { staging: "capabilities.actions.staging", promoted: "capabilities.actions.promoted", archived: "capabilities.actions.archived" } as const;

export const operationLabels = { promote: "capabilities.actions.promote", demote: "capabilities.actions.demote", archive: "capabilities.actions.archive", restore: "capabilities.actions.restore", delete: "capabilities.actions.remove" } as const;

export const rowActions = (entry: LibraryEntry): (keyof typeof operationLabels)[] => entry.status === "staging" ? ["promote", "archive", "delete"] : entry.status === "promoted" ? [...(entry.manual ? [] : ["promote" as const]), "demote", "archive", "delete"] : ["restore", "delete"];
