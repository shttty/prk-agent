export const SESSION_MESSAGE_TOOL_METADATA = {
  session_list: {
    name: "session_list",
    description: "List reachable sessions (self: true marks yours). Pass a controlled sessionId to inspect status, result and recent activity without waking it.",
  },
  session_send: {
    name: "session_send",
    description: "Send a peer message. Defaults to followUp toward a strict superior (main or owner-chain ancestor); steer otherwise. steer delivers at the next turn boundary; followUp after the run; abort (requires control) interrupts the run and active tool, then starts a turn with the same kernel. For expectReply, reply once using to and replyTo.",
  },
};
