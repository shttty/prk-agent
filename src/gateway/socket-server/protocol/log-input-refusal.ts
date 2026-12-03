import { object } from "../../wire/is-record.ts";

export function logInputRefusal(value: unknown, code: string): void {
  if (!object(value) || typeof value.method !== "string" || !["send", "filesUpload", "filesUploadChunk", "filesUploadFinish"].includes(value.method)) return;
  const legacy = value.method === "send" && object(value.params) && Object.hasOwn(value.params, "attachments");
  const detail = legacy ? "; send.attachments is unsupported, upload the file and send its path reference" : "";
  console.warn(`[${new Date().toISOString()}] Gateway ${value.method} refused (${code})${detail}.`);
}
