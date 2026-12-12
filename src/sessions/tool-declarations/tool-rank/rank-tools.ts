import { searchCatalog } from "@earendil-works/pi-codemode/discovery";
import { isSchemaObject } from "../python-stubs/is-schema-object.ts";

/** Pi's default result count for tool search. */
export const DEFAULT_SEARCH_LIMIT = 8;

/** Rank only the tool name, description and parameters, without namespace text or tool activation. */
export function rankTools<T extends { name: string; description: string; parameters?: unknown }>(tools: readonly T[], query: string, limit: number = DEFAULT_SEARCH_LIMIT): T[] {
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const candidates = tools.map(({ name, description, parameters }) => ({
    name, description, inputSchema: isSchemaObject(parameters) ? parameters : undefined,
  }));
  const ranked = searchCatalog({ tools: candidates, namespaces: [] }, query, limit);
  return ranked.map(({ name }) => byName.get(name)!);
}
