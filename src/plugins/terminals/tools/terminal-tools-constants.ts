import { Type } from "typebox";

export const name = Type.Optional(Type.String({ minLength: 1 }));
const integrationSchema = Type.Union([Type.Literal("ready"), Type.Literal("unavailable")]);
export const listResultSchema = Type.Object({
  terminals: Type.Array(Type.Object({
    name: Type.String(), owner: Type.Union([Type.Literal("model"), Type.Literal("human")]),
    label: Type.String(), integration: integrationSchema, note: Type.Optional(Type.String()),
  }, { additionalProperties: false })),
}, { additionalProperties: false });
export const resultSchema = Type.Object({
  name: Type.String(), command_id: Type.Union([Type.String(), Type.Null()]), command: Type.String(),
  status: Type.Union([Type.Literal("done"), Type.Literal("running"), Type.Literal("killed"), Type.Literal("unavailable")]),
  integration: Type.Optional(integrationSchema), note: Type.Optional(Type.String()),
  exit_code: Type.Union([Type.Number(), Type.Null()]), cwd: Type.String(), duration_ms: Type.Number(),
  output: Type.String(), truncated: Type.Boolean(), total_bytes: Type.Number(),
});

export const TERMINAL_TOOL_METADATA = {
  terminal_list: {
    name: "terminal_list",
    description: "List model and human terminals and their tracking status.",
  },
  terminal_textsend: {
    name: "terminal_textsend",
    description: "Run interactive or long commands as verbatim text plus Enter (default main; a new name opens bash). SSH: use prk_ssh <ssh args> at every Linux hop, including jump hosts. On hosts without bash, use plain ssh and read the raw screen; the login stays running and remote commands are untracked. End the turn to wait for events. Quiet means silence; check the screen. Let the user type sudo or SSH passwords directly.",
  },
  terminal_keysend: {
    name: "terminal_keysend",
    description: "Send shortcut keys as-is. Send text and answers with terminal_textsend.",
  },
  terminal_read: {
    name: "terminal_read",
    description: "Snapshot now: latest command output by default, visible screen with raw=true for REPLs or untracked shells, or a retained page with command and offset. Over-limit output keeps head and tail.",
  },
  terminal_set: {
    name: "terminal_set",
    description: "Change terminal notifications and output braking.",
  },
  terminal_close: {
    name: "terminal_close",
    description: "Close a terminal and its processes; close human tabs only on explicit user request.",
  },
};
