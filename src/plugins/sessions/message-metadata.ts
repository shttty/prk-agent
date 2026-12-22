export const SESSION_MESSAGE_TOOL_METADATA = {
  session_list: {
    name: "session_list",
    description: "List reachable sessions: without sessionId, a list of session rows (self: true marks yours); with a controlled sessionId, a dict of its status, result and recent activity, read without waking it.",
  },
  session_send: {
    name: "session_send",
    description: "Send a peer message. steer delivers at the next turn boundary; followUp after the run; abort (requires control) interrupts the run and active tool, then starts a turn with the same kernel. For expectReply, reply once using to and replyTo. To a session you do not control, send a question you need answered (expectReply: true) or one reply to a message that expects one (replyTo); deliver task results with session_result. Sessions do not exchange progress updates.",
  },
};
