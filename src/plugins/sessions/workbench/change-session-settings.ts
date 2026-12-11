import { defineTool } from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";
import { thinking } from "../derivation-protocol.ts";
import type { SessionsGateway } from "../gateway-types.ts";
import { response } from "../tools/format-response.ts";
import type { WorkbenchAdmin } from "./admin-types.ts";

export function createSessionSettingsTool(admin: WorkbenchAdmin, { identity: sessionId, limits }: SessionsGateway["schemas"]) {
  const parameters = Type.Union([
    Type.Object({ action: Type.Literal("rename"), sessionId, label: Type.String({ minLength: 1, maxLength: limits.labelChars }) }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("archive"), sessionId, confirm: Type.Literal(true) }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("unarchive"), group: sessionId }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("model"), sessionId, model: Type.String({ minLength: 1, maxLength: limits.modelChars, description: "Exact PROVIDER/MODEL from model_catalog" }) }, { additionalProperties: false }),
    Type.Object({ action: Type.Literal("thinking"), sessionId, level: thinking }, { additionalProperties: false }),
  ]);
  return defineTool({
    name: "session_settings", label: "会话设置", exposure: "deferred", parameters,
    description: "Rename a controlled session, archive it with its owned children, or restore an archive group. Model and thinking changes use the native controls and also update the saved defaults.",
    outputSchema: Type.Union([
      Type.Object({ ok: Type.Literal(true) }, { additionalProperties: false }),
      Type.Object({ group: sessionId }, { additionalProperties: false }),
    ]),
    async execute(_id, input) {
      switch (input.action) {
        case "archive": return response(await admin.archiveSession(input.sessionId, { confirm: input.confirm }));
        case "unarchive": return response(await admin.unarchiveSession(input.group));
        case "rename": await admin.renameSession(input.sessionId, input.label); break;
        case "model":
        case "thinking": await admin.changeSessionModel(input.sessionId, input); break;
      }
      return response({ ok: true });
    },
  });
}
