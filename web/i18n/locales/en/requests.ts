export default {
  error: {
    http: "Request failed (HTTP {{status}}).",
    parse: "Could not parse the service response.",
    timeout: "Request timed out.",
    connection: "Could not connect to the workbench service."
  }
} as const;
