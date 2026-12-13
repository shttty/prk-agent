import { rmSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { send } from "../connection/send-frame.mjs";
import { asError } from "../normalize-error.mjs";
import { readFileFrame } from "./read-file-frame.mjs";

export function offerWorkspaceFile(ctx, pending, { op, cwd, args }) {
  const { id, finish } = pending;
  const socket = join(ctx.socketDirectory, id);
  const server = createServer();
  server.maxConnections = 1;
  pending.workspace = {
    stream: undefined,
    close() {
      stopListening();
      this.stream?.destroy();
    },
  };
  server.on("error", finish);
  server.on("connection", (stream) => {
    if (!ctx.reverse.has(id) || pending.workspace.stream) return stream.destroy();
    pending.workspace.stream = stream;
    stopListening();
    void exchange(stream, args).then(
      (reply) => finish(undefined, reply),
      (error) => finish(new Error(`Workspace ${op} outcome unknown; do not replay: ${asError(error).message}`)),
    );
  });
  server.listen(socket, 1, () => {
    if (!ctx.reverse.has(id)) return stopListening();
    try { send(ctx, { kind: "workspaceFile", id, op, cwd, socket }); }
    catch (error) { finish(asError(error)); }
  });

  function stopListening() {
    if (!server.listening) return;
    server.close();
    try { rmSync(socket, { force: true }); }
    catch (error) { console.error(`[${new Date().toISOString()}] Workspace socket cleanup failed:`, error); }
  }
}

async function exchange(stream, args) {
  // The worker reads through LF, then writes its reply on the same open connection.
  const [reply] = await Promise.all([
    readFileFrame(stream, "workspace file result"),
    pipeline(argumentChunks(args), stream, { end: false }),
  ]);
  if (!reply || typeof reply !== "object" || Object.keys(reply).length !== 1 ||
      (!Object.hasOwn(reply, "result") && typeof reply.error !== "string")) {
    throw new TypeError("Invalid workspace file reply");
  }
  return reply;
}

function* argumentChunks(args) {
  const line = `${JSON.stringify(args)}\n`;
  for (let start = 0; start < line.length;) {
    let end = Math.min(start + 16 * 1024, line.length);
    // Do not split a surrogate pair across independent UTF-8 writes.
    if (line.codePointAt(end - 1) > 0xffff) end--;
    yield line.slice(start, end);
    start = end;
  }
}
