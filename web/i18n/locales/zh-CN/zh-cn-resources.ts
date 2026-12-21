import archive from "./archive.ts";
import artifacts from "./artifacts.ts";
import ask from "./ask.ts";
import backgroundTasks from "./background-tasks.ts";
import banners from "./banners.ts";
import capabilities from "./capabilities.ts";
import chat from "./chat.ts";
import composer from "./composer.ts";
import connection from "./connection.ts";
import debugTools from "./debug-tools.ts";
import delegation from "./delegation.ts";
import designSystem from "./design-system.ts";
import diff from "./diff.ts";
import entries from "./entries.ts";
import extensionUi from "./extension-ui.ts";
import fileTree from "./file-tree.ts";
import files from "./files.ts";
import gatewayRestart from "./gateway-restart.ts";
import instances from "./instances.ts";
import language from "./language.ts";
import layout from "./layout.ts";
import login from "./login.ts";
import mainSpace from "./main-space.ts";
import markdown from "./markdown.ts";
import memoryNotice from "./memory-notice.ts";
import memorySettings from "./memory-settings.ts";
import monitor from "./monitor.ts";
import nativeActions from "./native-actions.ts";
import payloads from "./payloads.ts";
import plugins from "./plugins.ts";
import prompt from "./prompt.ts";
import providerAuth from "./provider-auth.ts";
import providerModels from "./provider-models.ts";
import references from "./references.ts";
import requests from "./requests.ts";
import selectOptions from "./select-options.ts";
import send from "./send.ts";
import replay from "./replay.ts";
import session from "./session.ts";
import sessionChildren from "./session-children.ts";
import sessionDetails from "./session-details.ts";
import sessionDialogs from "./session-dialogs.ts";
import settings from "./settings.ts";
import shell from "./shell.ts";
import sidebar from "./sidebar.ts";
import soul from "./soul.ts";
import stage from "./stage.ts";
import stream from "./stream.ts";
import subsessions from "./subsessions.ts";
import targets from "./targets.ts";
import terminal from "./terminal.ts";
import theme from "./theme.ts";
import toolCalls from "./tool-calls.ts";
import transcript from "./transcript.ts";
import unreadable from "./unreadable.ts";
import usage from "./usage.ts";
import wire from "./wire.ts";
import workbench from "./workbench.ts";
import workspace from "./workspace.ts";

// One file per feature domain; its name is the first key segment.
export default {
  archive,
  artifacts,
  ask,
  backgroundTasks,
  banners,
  capabilities,
  chat,
  composer,
  connection,
  debugTools,
  delegation,
  designSystem,
  diff,
  entries,
  extensionUi,
  fileTree,
  files,
  gatewayRestart,
  instances,
  language,
  layout,
  login,
  mainSpace,
  markdown,
  memoryNotice,
  memorySettings,
  monitor,
  nativeActions,
  payloads,
  plugins,
  prompt,
  providerAuth,
  providerModels,
  references,
  requests,
  selectOptions,
  send,
  replay,
  session,
  sessionChildren,
  sessionDetails,
  sessionDialogs,
  settings,
  shell,
  sidebar,
  soul,
  stage,
  stream,
  subsessions,
  targets,
  terminal,
  theme,
  toolCalls,
  transcript,
  unreadable,
  usage,
  wire,
  workbench,
  workspace,
} as const;
