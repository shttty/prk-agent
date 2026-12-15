export default {
  closeError: "Dismiss error",
  detail: "Details",
  stack: { expand: "Expand notices", collapse: "Collapse notices" },
  modelFallback: { notice: "Model {{previousModel}} is unavailable. Switched to the default model {{model}}.", choose: "Choose model", acknowledge: "Confirm" },
  environment: {
    preparing: "Preparing environment…",
    transferring: "Preparing environment… {{transferred}} / {{total}} · {{percent}}%",
  },
  catalogUnavailable: "Native capability catalog unavailable: {{error}}",
  startFailed: "Could not start.",
  startFailedWithReason: "Could not start. {{reason}}",
} as const;
