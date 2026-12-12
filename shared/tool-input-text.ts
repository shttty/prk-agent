/** Multi-line inputs displayed as source rather than a JSON string literal. */
export function toolInputText(name: unknown, args: Record<string, unknown>) {
  if (typeof args.code === "string") return args.code;
  if (name === "write" && typeof args.path === "string" && args.path && typeof args.content === "string") return args.content;
  if (name === "bash" && typeof args.command === "string" && args.command) return args.command;
}
