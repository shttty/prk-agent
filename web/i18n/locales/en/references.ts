export default {
  error: {
    invalid: "The service did not return valid reference suggestions.",
    failed: "Could not look up file references on the target.",
    missingTarget: "This session has no available instance.",
    invalidPath: "Invalid path: backslashes and control characters are not allowed.",
    notDirectory: "Not a directory.",
    notFound: "The directory does not exist or is unreadable.",
    forbidden: "The target denied access to this directory.",
    unreachable: "Could not connect to the target."
  }
} as const;
