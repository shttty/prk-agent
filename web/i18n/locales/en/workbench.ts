export default {
  extension: {
    updateDetail: "Could not update the plugin UI. {{detail}}",
    failedDetail: "Plugin action failed. {{detail}}",
    update: "Could not update the plugin UI.",
    unavailable: "The plugin UI is no longer valid.",
    failed: "Plugin action failed."
  },
  content: {
    unavailable: "Session content is unavailable.",
    mismatch: "This tool content does not belong to the current session.",
    updated: "Tool content has changed. Try again.",
    switched: "Switched history for the current session."
  },
  snapshot: {
    unconfirmed: "Configuration change not confirmed.",
    invalidPolicies: "The workbench snapshot contains invalid delegation levels.",
    policiesFailed: "Delegation levels were not updated: invalid workbench update format.",
    invalidModels: "The service returned an invalid model catalog.",
    modelsFailed: "Could not load available models.",
    invalid: "Invalid workbench snapshot format.",
    invalidRefresh: "The service returned an invalid model catalog.",
    missingSession: "This session does not exist."
  }
} as const;
