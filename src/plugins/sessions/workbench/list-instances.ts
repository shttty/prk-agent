import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { response } from "../tools/format-response.ts";
import type { WorkbenchAdmin } from "./admin-types.ts";

export function createInstanceListTool(admin: WorkbenchAdmin) {
  return defineTool({
    name: "instance_list", label: "List instances", exposure: "deferred",
    description: "List configured execution instances for session and project target selection. Does not connect to instances or return their connection configuration.",
    parameters: Type.Object({}, { additionalProperties: false }),
    outputSchema: Type.Object({ instances: Type.Array(Type.Object({
      id: Type.String(), label: Type.String(), local: Type.Boolean(), tags: Type.Array(Type.String()),
      python: Type.Optional(Type.String()),
      configurationIssue: Type.Optional(Type.Object({ code: Type.Literal("SSH_COMMAND_REQUIRED"), message: Type.String() }, { additionalProperties: false })),
    }, { additionalProperties: false })) }, { additionalProperties: false }),
    annotations: { readOnlyHint: true },
    async execute() { return response({ instances: admin.listInstances() }); },
  });
}
