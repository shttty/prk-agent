import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { response } from "../tools/format-response.ts";
import type { WorkbenchAdmin } from "./admin-types.ts";

export const catalogFields = {
  models: Type.Array(Type.Object({
    value: Type.String(), label: Type.String(), provider: Type.String(), thinkingLevels: Type.Array(Type.String()), contextWindow: Type.Number(),
  }, { additionalProperties: false })),
  defaultModel: Type.Optional(Type.String()), defaultThinkingLevel: Type.Optional(Type.String()),
};

export function createModelCatalogTool(admin: WorkbenchAdmin) {
  return defineTool({
    name: "model_catalog", label: "List available models", exposure: "deferred",
    description: "List the Gateway's currently available models, their exact provider/model IDs and supported thinking levels without refreshing provider catalogs.",
    parameters: Type.Object({}, { additionalProperties: false }),
    outputSchema: Type.Object(catalogFields, { additionalProperties: false }),
    annotations: { readOnlyHint: true },
    async execute() { return response(await admin.modelCatalog()); },
  });
}
