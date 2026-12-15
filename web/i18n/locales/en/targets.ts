export default {
  browse: {
    invalid: "The service returned an invalid directory result."
  },
  remove: {
    deleted: "Instance configuration deleted.",
    failed: "Failed to delete instance.",
    unconfirmed: "Instance deletion unconfirmed."
  },
  config: {
    deploymentUnconfirmed: "Remote environment status unconfirmed.",
    invalid: "The service didn’t return a matching instance configuration.",
    invalidInspection: "The service returned an invalid verification result."
  },
  reload: {
    refreshed: "Instance configuration refreshed.",
    failed: "Failed to refresh instance configuration.",
    unconfirmed: "Instance configuration refresh unconfirmed."
  },
  save: {
    saved: "Instance saved.",
    added: "Instance added.",
    failed: "Failed to save instance.",
    unconfirmed: "Instance configuration save unconfirmed."
  }
} as const;
