import type { ToolSource } from "../../codemode/tool-library/library-types.ts";

const BUILTIN_HELPER_NAMES = new Set([
  "bash", "read", "write", "edit", "glob", "grep", "ls", "disk_usage",
  "phase", "raw_io", "tool", "tool_bin", "library_sync",
]);
const IMPORT_LINE = /^(?:import\s+[A-Za-z_][A-Za-z0-9_.,\s]*|from\s+[A-Za-z_.][A-Za-z0-9_.]*\s+import\s+[A-Za-z0-9_.*,\s()]+)$/;
const TRIPLE_QUOTES = ['"'.repeat(3), "'".repeat(3)] as const;

/** Deterministic structural guard before persisting a reviewed Python tool into ToolLibrary. */
export function validateToolSource(input: ToolSource, reservedNames: readonly string[] = []): ToolSource {
  const name = input.name.trim();
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error("Tool name must be a valid Python identifier.");
  if (BUILTIN_HELPER_NAMES.has(name) || reservedNames.includes(name)) {
    throw new Error(`Persisted tool name conflicts with a preinstalled kernel helper: ${name}`);
  }
  const reason = input.reason.trim();
  if (!reason) throw new Error("Persisted tools require a nonblank reason describing future tasks that will reuse them.");
  const docstring = input.docstring.trim();
  if (!docstring) throw new Error("Persisted tools require a nonblank docstring.");
  const signature = input.signature.trim();
  if (!signature.startsWith("(") || !signature.includes(")")) throw new Error("Persisted tools require a valid Python signature starting with '('.");
  const imports = input.imports.map((item) => item.trim()).filter(Boolean);
  for (const statement of imports) {
    if (statement.includes("\n") || statement.includes("\r") || statement.includes(";") || !IMPORT_LINE.test(statement)) {
      throw new Error(`Invalid import statement for persisted tool: ${statement}`);
    }
  }
  const source = dedent(input.source);
  validateFunctionBody(name, source);
  return { name, source, signature, docstring, imports, reason };
}

function dedent(raw: string): string {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[0]!.trim()) lines.shift();
  while (lines.length && !lines.at(-1)!.trim()) lines.pop();
  const indents = lines.filter((line) => line.trim()).map((line) => line.match(/^[ \t]*/)?.[0].length ?? 0);
  const margin = indents.length ? Math.min(...indents) : 0;
  return lines.map((line) => line.slice(margin)).join("\n");
}

function validateFunctionBody(name: string, source: string): void {
  const lines = source.split("\n");
  const first = lines[0] ?? "";
  if (first.startsWith("@")) throw new Error("Persisted tool source must not include decorators.");
  if (/^async\s+def\b/.test(first)) throw new Error("Persisted tools must be synchronous Python functions, not async def.");
  if (!new RegExp(`^def\\s+${name}\\s*\\(`).test(first)) {
    throw new Error(`Persisted tool source must define synchronous function 'def ${name}(...)'.`);
  }
  let headerEnd = -1;
  let parenDepth = 0;
  for (let index = 0; index < lines.length; index++) {
    const line = stripLineComment(lines[index]!);
    for (const ch of line) {
      if (ch === "(" || ch === "[" || ch === "{") parenDepth++;
      else if (ch === ")" || ch === "]" || ch === "}") parenDepth = Math.max(0, parenDepth - 1);
    }
    if (parenDepth === 0 && line.trimEnd().endsWith(":")) { headerEnd = index; break; }
  }
  if (headerEnd < 0) throw new Error("Persisted tool function header is incomplete.");
  let bodyLines = 0;
  let tripleQuote: string | undefined;
  for (let index = headerEnd + 1; index < lines.length; index++) {
    const line = lines[index]!;
    if (tripleQuote) {
      if (line.includes(tripleQuote)) tripleQuote = undefined;
      continue;
    }
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (!/^[ \t]/.test(line)) throw new Error("Persisted tool source must contain only a single top-level function definition.");
    bodyLines++;
    tripleQuote = openTripleQuote(trimmed);
  }
  if (bodyLines === 0) throw new Error("Persisted tool function body cannot be empty.");
}

function stripLineComment(line: string): string {
  let quote: string | undefined;
  for (let index = 0; index < line.length; index++) {
    const ch = line[index]!;
    if (quote) {
      if (ch === "\\") { index++; continue; }
      if (ch === quote) quote = undefined;
      continue;
    }
    if (ch === "'" || ch === '"') { quote = ch; continue; }
    if (ch === "#") return line.slice(0, index);
  }
  return line;
}

function openTripleQuote(line: string): string | undefined {
  for (const mark of TRIPLE_QUOTES) {
    const matches = line.split(mark).length - 1;
    if (matches % 2 === 1) return mark;
  }
  return undefined;
}
