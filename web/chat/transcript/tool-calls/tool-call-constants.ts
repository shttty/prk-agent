import { IconCheck, IconCode, IconFileText, IconFilePencil, IconTerminal2, IconSearch, IconMessageCircleQuestion, IconMail, IconListDetails, IconGitBranch } from "@tabler/icons-react";
import { IconLoader2 } from "@tabler/icons-react";
import { IconPlayerStopFilled } from "@tabler/icons-react";
import { IconAlertCircle } from "@tabler/icons-react";
import { IconHelpCircle } from "@tabler/icons-react";
import { IconCircleDashed } from "@tabler/icons-react";
export const TOOL_STATE_ICONS = { done: IconCheck, running: IconLoader2, interrupted: IconPlayerStopFilled, error: IconAlertCircle, unknown: IconHelpCircle, pending: IconCircleDashed };

export const TOOL_TITLES = new Map(Object.entries({ session_send: "toolCalls.title.send", session_list: "toolCalls.title.list", session_manage: "toolCalls.title.manage" } as const));

export const TOOL_ACTION_ICONS = new Map(Object.entries({
  kernel_code: IconCode, read: IconFileText, edit: IconFilePencil, write: IconFilePencil,
  bash: IconTerminal2, grep: IconSearch, find: IconSearch, ask: IconMessageCircleQuestion,
  session_send: IconMail, session_list: IconListDetails, session_spawn: IconGitBranch,
}));

export const TOOL_RESULT_ROWS = 4;
