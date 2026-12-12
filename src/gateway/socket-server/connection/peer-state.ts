import type { FileDownload, FileUpload } from "../../../workspace/target-files/files-types.ts";
import type { Listener } from "../../../workspace/terminals/terminals-types.ts";
import type { Socket } from "node:net";
import type { ListenerContext } from "../listener-state.ts";

export interface PeerContext {
  readonly listener: ListenerContext;
  readonly socket: Socket;
  unsubscribeHost: (() => void) | undefined;
  unsubscribeSessions: (() => void) | undefined;
  terminal?: { listener: Listener; unsubscribe(): void };
  subscribedSessionId: string | undefined;
  unsubscribeRoutes: (() => void) | undefined;
  releaseEntry?: () => void;
  fileTransfer?: { method: "filesDownload"; stream: FileDownload } | { method: "filesUpload"; stream: FileUpload };
  advancingFileTransfer?: boolean;
  lastId: number;
  pending: number;
}

export type Respond = (id: number, result: unknown) => boolean;
