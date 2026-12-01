import { USER_WAIT_CALLBACK } from "../../../codemode/kernel-protocol/kernel-protocol-schema.ts";

const DESCRIPTION = "Ask when a material tradeoff needs the user's decision. Otherwise choose and state the conservative default. Batch 2–5 concrete options per question; the UI offers free text and discussion.";

export const ASK_TOOL_METADATA = { name: USER_WAIT_CALLBACK, description: DESCRIPTION };
