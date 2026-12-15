import archive from "./archive.ts";
import ask from "./ask.ts";
import backgroundTasks from "./background-tasks.ts";
import banners from "./banners.ts";
import composer from "./composer.ts";
import connection from "./connection.ts";
import debugTools from "./debug-tools.ts";
import delegation from "./delegation.ts";
import designSystem from "./design-system.ts";
import diff from "./diff.ts";
import extensionUi from "./extension-ui.ts";
import fileTree from "./file-tree.ts";
import files from "./files.ts";
import instances from "./instances.ts";
import layout from "./layout.ts";
import monitor from "./monitor.ts";
import nativeActions from "./native-actions.ts";
import payloads from "./payloads.ts";
import prompt from "./prompt.ts";
import references from "./references.ts";
import requests from "./requests.ts";
import send from "./send.ts";
import session from "./session.ts";
import sessionChildren from "./session-children.ts";
import sessionDetails from "./session-details.ts";
import sessionDialogs from "./session-dialogs.ts";
import shell from "./shell.ts";
import sidebar from "./sidebar.ts";
import stage from "./stage.ts";
import stream from "./stream.ts";
import targets from "./targets.ts";
import terminal from "./terminal.ts";
import unreadable from "./unreadable.ts";
import workbench from "./workbench.ts";
import workspace from "./workspace.ts";

// One file per feature domain; its name is the first key segment.
export default {
  archive,
  ask,
  backgroundTasks,
  banners,
  composer,
  connection,
  debugTools,
  delegation,
  designSystem,
  diff,
  extensionUi,
  fileTree,
  files,
  instances,
  layout,
  monitor,
  nativeActions,
  payloads,
  prompt,
  references,
  requests,
  send,
  session,
  sessionChildren,
  sessionDetails,
  sessionDialogs,
  shell,
  sidebar,
  stage,
  stream,
  targets,
  terminal,
  unreadable,
  workbench,
  workspace,
} as const;
