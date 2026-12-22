import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { AskEnvironment } from "./tools/ask-types.ts";
import { createAskTool } from "./tools/create-tool.ts";
import { renderAsk } from "./prompt/render.ts";

export function assembleAskPlugin(env: AskEnvironment, runtime: {
  enabled(): boolean;
  callableTools(): readonly string[];
}): ExtensionFactory {
  return (pi) => {
    pi.registerTool(createAskTool(env));
    pi.on("before_agent_start", (event) => {
      const content = runtime.enabled() ? renderAsk(runtime.callableTools()) : "";
      if (content) event.systemPromptOptions.sections.ask = content;
    });
  };
}
