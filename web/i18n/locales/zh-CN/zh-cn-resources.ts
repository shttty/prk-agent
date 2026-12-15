import archive from "./archive.ts";
import banners from "./banners.ts";
import connection from "./connection.ts";
import delegation from "./delegation.ts";
import send from "./send.ts";
import sessionChildren from "./session-children.ts";
import sessionDetails from "./session-details.ts";
import sessionDialogs from "./session-dialogs.ts";
import sidebar from "./sidebar.ts";
import unreadable from "./unreadable.ts";

// One file per feature domain; its name is the first key segment.
export default {
  archive,
  banners,
  connection,
  delegation,
  send,
  sessionChildren,
  sessionDetails,
  sessionDialogs,
  sidebar,
  unreadable,
} as const;
