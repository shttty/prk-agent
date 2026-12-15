export default {
  page: { title: "PRK · Sign in", heading: "Verify access", hint: "Enter your access token to open the workbench." },
  form: { token: "Access token", submit: "Sign in" },
  toggle: { show: "Show", hide: "Hide", showLabel: "Show access token", hideLabel: "Hide access token" },
  error: {
    missing: "Enter your access token.",
    invalid: "Invalid access token. Check it and try again.",
    failed: "Sign-in failed ({{status}}).",
    network: "Unable to connect to the service. Try again later.",
  },
} as const;
