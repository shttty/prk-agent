/** A root directory on each target: an absolute POSIX path or `~/...`, which expands to the target's home. */
export function parseTargetRoot(field: string, value: unknown, fallback: string): string {
  const root = value === undefined ? fallback : value;
  if (typeof root !== "string" || (!root.startsWith("/") && !root.startsWith("~/")) || /\p{Cc}/u.test(root)) {
    throw new Error(`Invalid PRK configuration: ${field} must be an absolute target path or ~/ path without control characters.`);
  }
  return root;
}
