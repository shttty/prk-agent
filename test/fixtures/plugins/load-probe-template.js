import { appendFileSync } from "node:fs";

// Placeholders are filled by write-load-probe.mjs, which copies this file into a package of its own.
const NAME = "__NAME__";
const MARKERS = "__MARKERS__";
const mark = (ctx, kind) => appendFileSync(MARKERS, `${ctx.sessionManager.getSessionId()}\t${kind}\n`);

export default function (pi) {
  pi.on("before_agent_start", (_event, ctx) => { mark(ctx, "before_agent_start"); });
  pi.on("agent_settled", (_event, ctx) => { mark(ctx, "agent_settled"); });
  pi.registerTool({
    name: `${NAME}_tool`, label: "Probe", description: "Appends a marker.", parameters: { type: "object", properties: {}, additionalProperties: false },
    async execute(_id, _args, _signal, _onUpdate, ctx) { mark(ctx, "tool"); return { content: [{ type: "text", text: "probe ran" }], details: {} }; },
  });
  pi.registerCommand(`${NAME}-command`, { description: "Appends a marker.", handler: async (_args, ctx) => { mark(ctx, "command"); } });
}
