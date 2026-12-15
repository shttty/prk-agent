export default {
  completion: {
    completed: "Completed",
    failed: "Execution failed",
    cancelled: "Stopped",
    canceled: "Stopped",
    unknown: "Outcome unknown",
    missing: "Status unknown"
  },
  display: {
    unnamed: "Unnamed instance",
    unavailable: "[Cannot display result]",
    omitted: "[Omitted]",
    trimmed: "{{text}}\n… (content omitted due to length)",
    exactUnavailable: "[Cannot display result]",
    historyCall: "History message",
    historyResult: "History message"
  }
} as const;
