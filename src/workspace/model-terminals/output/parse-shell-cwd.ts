export function parseShellCwd(data: string): string | undefined {
  const file = data.startsWith("file://");
  if (!file && !data.startsWith("kitty-shell-cwd://")) return undefined;
  const slash = data.indexOf("/", file ? "file://".length : "kitty-shell-cwd://".length);
  if (slash < 0) return undefined;
  const path = data.slice(slash);
  if (file) {
    try { return decodeURIComponent(path); }
    catch { return path; } // PRK Bash also emits raw paths, including literal percent signs.
  }
  return path;
}
