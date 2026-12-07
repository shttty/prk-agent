import { randomUUID } from "node:crypto";
import { renameSync, rmSync, writeFileSync } from "node:fs";
import type { SubscriptionRecord } from "../subscription-types.ts";

export function saveSubscriptions(path: string, rows: readonly SubscriptionRecord[]): void {
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    writeFileSync(temporary, `${JSON.stringify(rows, null, 2)}\n`);
    renameSync(temporary, path);
  } finally { rmSync(temporary, { force: true }); }
}
