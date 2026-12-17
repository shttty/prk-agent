#!/usr/bin/env node
import { parseArgs } from "node:util";
import { planMigration } from "./archive-migration/plan-migration.mjs";
import { applyMigration } from "./pienv-migration/apply-migration.mjs";

try {
  const { values } = parseArgs({ options: {
    home: { type: "string" }, apply: { type: "boolean" }, "gateway-stopped": { type: "boolean" },
  } });
  if (values.apply && !values["gateway-stopped"]) throw new Error("Stop every Gateway using this home, then pass --apply --gateway-stopped");
  const plan = planMigration(values.home);
  const result = values.apply ? applyMigration(plan) : { home: plan.home, dryRun: true, changes: plan.preservation };
  console.log(JSON.stringify({ at: new Date().toISOString(), directory: plan.directory, scanned: plan.scanned, ...result }, null, 2));
} catch (error) {
  console.error(`${new Date().toISOString()} ${error.message}`);
  process.exitCode = 1;
}
