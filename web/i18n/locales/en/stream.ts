export default {
  activity: {
    errorDetail: "{{operationId}} · {{error}}",
    rejectedMessage: "Request rejected. Message not sent.",
    rejected: "Request rejected",
    cancelling: "Cancellation requested · Completion not yet confirmed",
    cleanup: "Session ended · Resource cleanup unconfirmed",
    completed: "Final operation status · {{status}}"
  },
  snapshot: {
    invalid: "The service returned an invalid session snapshot."
  },
  history: {
    invalid: "The service returned an invalid history page.",
    boundary: "Invalid history page boundary.",
    failed: "Could not load earlier history.",
    invalidThrough: "The service returned an invalid history page.",
    boundaryThrough: "Invalid history page boundary.",
    throughFailed: "Could not load the requested turn."
  },
  connection: {
    unsupported: "This browser does not support live connections.",
    failed: "Could not load the session. Try again."
  },
  refresh: {
    invalid: "The service returned an invalid history page.",
    failed: "Could not load the latest history."
  }
} as const;
