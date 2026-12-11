import type { ExtensionFactory } from "@earendil-works/pi-coding-agent";
import type { DelegationLevel } from "../../config/session/delegation-levels.ts";
import type { SessionsGateway } from "./gateway-types.ts";
import { renderSessions } from "./prompt/render.ts";
import { createSpawnTool } from "./tools/spawn.ts";
import { createResultTool } from "./tools/submit-result.ts";
import { createManageTool } from "./tools/manage-session.ts";
import { createEntrySendTool } from "./tools/send-to-entry.ts";
import { createMessagingTools } from "./tools/create-messaging-tools.ts";
import { createSpaceStatusTool } from "./space-status/create-space-status-tool.ts";
import { createSubscribeSessionTool } from "./tools/subscribe-session.ts";
import { createOpenSessionTool } from "./tools/open-session.ts";
import { createReadTool } from "./tools/read-tool.ts";
import { applyPeerRoster } from "./roster/apply-peer-roster.ts";
import { renderMain } from "./prompt/main/render.ts";
import { createProjectManageTool } from "./workbench/manage-project.ts";
import { createSessionSettingsTool } from "./workbench/change-session-settings.ts";
import { createInstanceListTool } from "./workbench/list-instances.ts";
import { createModelCatalogTool } from "./workbench/list-models.ts";
import { createModelCatalogRefreshTool } from "./workbench/refresh-model-catalog.ts";

export function assembleSessionsPlugin(gateway: SessionsGateway | undefined, runtime: {
  enabled(): boolean;
  callableTools(): readonly string[];
  delegation(): DelegationLevel;

}): ExtensionFactory {
  return (pi) => {
    if (gateway) {
      pi.on("context", (event, context) => applyPeerRoster(event, context, pi, gateway.readPeerRoster));
      for (const tool of [createSpaceStatusTool(gateway), createSpawnTool(gateway), createOpenSessionTool(gateway), createSubscribeSessionTool(gateway), createResultTool(gateway), createManageTool(gateway), createEntrySendTool(gateway), createReadTool(gateway), ...createMessagingTools(gateway)]) pi.registerTool(tool);
      const admin = gateway.workbenchAdmin;
      if (admin && gateway.isMain()) {
        pi.registerTool(createProjectManageTool(admin, gateway.schemas));
        pi.registerTool(createSessionSettingsTool(admin, gateway.schemas));
        pi.registerTool(createInstanceListTool(admin));
        pi.registerTool(createModelCatalogTool(admin));
        pi.registerTool(createModelCatalogRefreshTool(admin));
      }
    }

    pi.on("context_with_system", (event) => {
      const content = runtime.enabled() ? renderSessions(gateway?.identity(), runtime.delegation(), runtime.callableTools(), gateway?.spawnableRoles(), gateway?.delegationSettings().delegationPolicies) : "";
      return { messages: event.messages.map((message) => message.role !== "system" ? message : {
        ...message, sections: {
          ...message.sections,
          sessions: content ? `<sessions>\n${content}\n</sessions>` : null,
          ...(gateway?.isMain() ? { main: renderMain(gateway.mainInstructions?.()) } : {}),
        },
      }) };
    });
  };
}
