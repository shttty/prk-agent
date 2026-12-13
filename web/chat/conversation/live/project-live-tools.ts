import { safeText } from "../../../workbench/payloads/safe-text.js";
import type { ToolCallPart, ToolRecord } from "../conversation-types.ts";
import { startedAtValue } from "../tools/started-at-value.ts";
import { toolPart } from "../tools/tool-part.ts";

type PositionedTool = { slot: number; part: ToolCallPart };

/** Placed tools still occupy an afterTools slot, and suppress the plugin's tool-free text replacement. */
export function projectLiveTools(runs: Map<string, ToolRecord>, placed: Set<string>) {
  const groups = new Map<string, { key: string; record: ToolRecord; index: number }[]>();
  for (const [key, record] of runs) {
    if (!record.run) continue;
    const id = safeText(record.run.operationId) || "live";
    const group = groups.get(id) ?? [];
    group.push({ key, record, index: group.length });
    groups.set(id, group);
  }
  const tools = new Map<string, PositionedTool[]>();
  const activeIds: string[] = [];
  for (const [id, group] of groups) {
    const rows: PositionedTool[] = [];
    tools.set(id, rows);
    if (group.every(({ key }) => placed.has(key))) continue;
    activeIds.push(id);
    group.sort((left, right) => {
      const delta = startedAtValue(left.record) - startedAtValue(right.record);
      return Number.isFinite(delta) && delta !== 0 ? delta : left.index - right.index;
    });
    for (const [slot, { key, record }] of group.entries()) {
      if (!placed.has(key)) rows.push({ slot, part: toolPart(record.call, record.result, record.run) });
    }
  }
  return { tools, activeIds };
}
