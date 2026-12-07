export const DERIVED_TOOL_METADATA = {
  session_spawn: {
    name: "session_spawn",
    description: "Spawn children for independent tasks. Children start with no conversation history; put shared context in context and do not repeat it in tasks[].task. Choose the best-fit role, keep investigation and edits for each slice with one child, give parallel tasks non-overlapping files, and integrate shared changes yourself. Admission is per task; retry rejected tasks only.",
  },
  session_result: {
    name: "session_result",
    description: "Deliver the result to your parent with this tool. Destroy or transfer owned children first. Cite file:line and commands with exit codes; match the task's outputSchema.",
  },
  session_manage: {
    name: "session_manage",
    description: "Manage a session you control as main or an ancestor: destroy its subtree, offer child transfer, or set project. Accept a transfer offered to you.",
  },
};
