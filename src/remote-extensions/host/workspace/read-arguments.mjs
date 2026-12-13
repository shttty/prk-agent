import { createConnection } from "node:net";
import { isAbsolute } from "node:path";
import { Value } from "typebox/value";
import { editSchema, readSchema, writeSchema } from "../../target-channel/target-files/file-schema.ts";
import { readFileFrame } from "./read-file-frame.mjs";

export async function readArguments({ name, args, socket }, signal) {
  if (name === "read") {
    if (socket !== undefined || !Value.Check(readSchema, args)) throw new TypeError("Invalid workspace read");
    return args;
  }
  if ((name !== "edit" && name !== "write") || typeof socket !== "string" || !isAbsolute(socket)) {
    throw new TypeError("Workspace mutations require a kernel socket");
  }
  const stream = createConnection({ path: socket, signal });
  const input = await readFileFrame(stream, "kernel file arguments");
  if (!Value.Check(name === "edit" ? editSchema : writeSchema, input) || input.path !== args.path ||
      (name === "edit" && input.edits.length !== args.edits)) throw new Error("Kernel file arguments do not match workspace call");
  return input;
}
