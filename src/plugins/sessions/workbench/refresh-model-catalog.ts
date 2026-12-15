import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { response } from "../tools/format-response.ts";
import type { WorkbenchAdmin } from "./admin-types.ts";
import { catalogFields } from "./list-models.ts";

export function createModelCatalogRefreshTool(admin: WorkbenchAdmin) {
  return defineTool({
    name: "model_catalog_refresh", label: "Refresh model catalog", exposure: "deferred",
    description: "Refresh provider model catalogs and list available models. Reports warnings for providers that kept their stored catalogs.",
    parameters: Type.Object({}, { additionalProperties: false }),
    outputSchema: Type.Object({ ...catalogFields, refreshWarnings: Type.Optional(Type.Array(Type.String())) }, { additionalProperties: false }),
    async execute() { return response(await admin.modelCatalogRefresh()); },
  });
}
