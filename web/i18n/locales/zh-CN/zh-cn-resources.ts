import archive from "./archive.ts";
import banners from "./banners.ts";
import connection from "./connection.ts";
import delegation from "./delegation.ts";
import designSystem from "./design-system.ts";
import layout from "./layout.ts";
import nativeActions from "./native-actions.ts";
import payloads from "./payloads.ts";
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
import unreadable from "./unreadable.ts";
import workbench from "./workbench.ts";

// One file per feature domain; its name is the first key segment.
export default {
  archive,
  banners,
  connection,
  delegation,
  designSystem,
  layout,
  nativeActions,
  payloads,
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
  unreadable,
  workbench,
} as const;
