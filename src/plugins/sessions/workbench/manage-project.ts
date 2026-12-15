import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import type { SessionsGateway } from "../gateway-types.ts";
import { response } from "../tools/format-response.ts";
import type { WorkbenchAdmin } from "./admin-types.ts";

export function createProjectManageTool(admin: WorkbenchAdmin, { identity: projectId, limits }: SessionsGateway["schemas"]) {
  const name = Type.String({ minLength: 1, maxLength: limits.labelChars });
  const defaultTarget = Type.Union([projectId, Type.Null()]);
  const defaultCwd = Type.Union([Type.String({ minLength: 1, maxLength: limits.cwdChars }), Type.Null()]);
  const parameters = Type.Union([
    Type.Object({ action: Type.Literal("create"), name, defaultTarget: Type.Optional(defaultTarget), defaultCwd: Type.Optional(defaultCwd) }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("update"), projectId, defaultTarget, defaultCwd }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("rename"), projectId, name }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("archive"), projectId, confirm: Type.Literal(true) }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("unarchive"), projectId }, { additionalProperties: false }),
  ]);
  return defineTool({
    name: "project_manage", label: "Manage projects", exposure: "deferred", parameters,
    description: "Create, rename, set defaults for, archive, or restore a project. Update replaces both defaults; use null to clear. Archiving includes the project's sessions. Restoring only reactivates the project record; restore sessions separately by archive group.",
    outputSchema: Type.Union([
      Type.Object({ id: projectId, name, created: Type.Optional(Type.String()), defaultTarget: Type.Optional(projectId), defaultCwd: Type.Optional(Type.String()) }, { additionalProperties: false }),
      Type.Object({ ok: Type.Literal(true) }, { additionalProperties: false }),
      projectArchiveResult(projectId),
    ]),
    async execute(_id, input) {
      switch (input.action) {
        case "create": return response(admin.createProject(input));
        case "update": return response(admin.updateProject(input.projectId, input));
        case "rename": return response(admin.renameProject(input.projectId, input.name));
        case "archive": return response(await admin.archiveProject(input.projectId, { confirm: input.confirm }));
        case "unarchive": return response(admin.unarchiveProject(input.projectId));
      }
    },
  });
}

function projectArchiveResult(projectId: SessionsGateway["schemas"]["identity"]) {
  const sessions = Type.Array(Type.Object({
    sessionId: projectId, label: Type.Optional(Type.String()), owner: Type.Union([projectId, Type.Null()]), state: Type.String(),
    lifecycle: Type.Optional(Type.String()), phase: Type.Optional(Type.String()),
  }, { additionalProperties: false }));
  return Type.Object({
    projectId, archived: sessions, unarchived: sessions,
    error: Type.Optional(Type.Object({ code: Type.String(), message: Type.String() }, { additionalProperties: false })),
  }, { additionalProperties: false });
}
