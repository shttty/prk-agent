import { DEFAULT_DERIVED_SCHEMAS } from "../../../src/plugins/sessions/default-schema.ts";
import { parsePrkConfig } from "../../../src/config/document/parse-prk-config.ts";
import { assembleCatalogPlugins } from "../../../src/sessions/global-catalog/assemble-catalog-plugins.ts";
import { createSkillTools } from "../../../src/sessions/skill-library/create-tools.ts";
import { createPluginConfigTool } from "../../../src/sessions/plugin-config/create-tool.ts";
import { createTargetFileTools } from "../../../src/sessions/target-files/create-tools.ts";
import { createSkillReviewTools } from "../../../src/sessions/learning-review/create-skill-review-tools.ts";
import { createToolReviewTool } from "../../../src/sessions/learning-review/create-tool-review-tool.ts";
import { createKernelToolDefinition } from "../../../src/plugins/kernel/create-kernel-tool-definition.ts";
import { registerCellTools } from "../../../src/plugins/kernel/register-cell-tools.ts";
import { registerLanguageTool } from "../../../src/plugins/kernel/register-language-tool.ts";

/** Collect the published definitions without executing any tool, running hooks, or loading third-party plugins. */
export function collectBuiltinTools() {
  const directory = process.cwd();
  const config = parsePrkConfig({ memory: { enabled: true } });
  const skillLibrary = { createTools: (skills) => createSkillTools({ directory }, skills) };
  const toolLibrary = { subscribe: () => () => {}, list: () => [{ name: "fixture", signature: "()", docstring: "A saved tool.", status: "staging" }] };
  const input = {
    config, skillLibrary, toolLibrary, sessions: { schemas: DEFAULT_DERIVED_SCHEMAS, sessionOptions: config.session },
    memoryStore: { settings: () => ({ layers: [] }) }, pluginConfig: { createTool: () => createPluginConfigTool({}) },
  };
  const tools = [];
  const pi = { registerTool: (definition) => tools.push(definition), on: () => () => {}, registerCommand: () => {} };
  for (const { factory } of assembleCatalogPlugins({ input }, { getSessionId: () => "fixture" })) factory(pi);
  registerCellTools(pi, {}, () => undefined);
  registerLanguageTool(pi);
  tools.push(createKernelToolDefinition("target", true, undefined, "bun"));
  tools.push(...createTargetFileTools(() => undefined, directory));
  tools.push(...createSkillReviewTools(skillLibrary, true, () => {}), createToolReviewTool(toolLibrary, () => [], () => {}));
  return tools.map(({ name, description, parameters, outputSchema }) => JSON.parse(JSON.stringify({ name, description, parameters, outputSchema })));
}
