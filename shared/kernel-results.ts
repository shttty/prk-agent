export type KernelRow = ["file", string] | ["text" | "path"] | ["find", number, number, number]
  | ["line" | ">" | "+" | "-" | " ", number, number] | ["count", number];
export type KernelShape =
  | { kind: "value"; value: unknown[] | Record<string, unknown>; tuple?: "root" | "rows" }
  | { kind: "bash"; code: number; timedOut: boolean; stderr?: number; exit?: number }
  | { kind: "read" | "grep" | "find" | "edit" | "sub"; path?: string; rows: KernelRow[] };
export type KernelResult = { start: number; end: number; shape: KernelShape };

// Offsets are into the original UTF-16 body (including ANSI), excluding the final LF.
// Return offsets relative to the visible suffix. Only file results can be cut between marked rows.
export function kernelResults(text: string, candidates: unknown, from = 0): KernelResult[] | undefined {
  if (!Array.isArray(candidates) || candidates.length > 64) return;
  const results: KernelResult[] = [];
  let previous = -1;
  for (const item of candidates) {
    if (!record(item) || !index(item.start) || !index(item.end)) return;
    const { start, end, shape } = item;
    if (start <= previous || start >= end || end > text.length || (start && text[start - 1] !== "\n")
      || (end < text.length && text[end] !== "\n")) return;
    previous = end;
    if (end <= from) continue;
    const lines = text.slice(start, end).split("\n");
    if (!validShape(shape, lines)) return;
    if (start >= from) results.push({ start: start - from, end: end - from, shape });
    else if ("rows" in shape) {
      let cut = start, count = 0, path = shape.path;
      while (cut < from && count < shape.rows.length) {
        const mark = shape.rows[count];
        if (mark?.[0] === "file") path = mark[1];
        cut += (lines[count++] ?? "").length + 1;
      }
      if (count < shape.rows.length && cut < end) results.push({ start: cut - from, end: end - from,
        shape: { ...shape, path, rows: shape.rows.slice(count) } });
    }
  }
  return results.length ? results : undefined;
}

function index(n: unknown): n is number {
  return typeof n === "number" && Number.isSafeInteger(n) && n >= 0;
}

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validShape(shape: unknown, lines: string[]): shape is KernelShape {
  if (!record(shape)) return false;
  const { kind, value, code, timedOut, stderr, exit, path, rows } = shape;
  if (kind === "value") {
    if (shape.tuple === undefined) return Object.keys(shape).length === 2 && (Array.isArray(value) || record(value)) && plain(value, 0);
    if (Object.keys(shape).length !== 3 || !Array.isArray(value) || (shape.tuple !== "root" && shape.tuple !== "rows")) return false;
    const tuples = shape.tuple === "root" ? [value] : value;
    const width = Array.isArray(tuples[0]) ? tuples[0].length : 0;
    return width > 0 && tuples.every(row => Array.isArray(row) && row.length === width && row.every(cell =>
      cell === null || typeof cell === "string" || typeof cell === "boolean" || Number.isSafeInteger(cell)));
  }
  if (kind === "bash") return Number.isSafeInteger(code) && typeof timedOut === "boolean"
    && (stderr === undefined || (index(stderr) && stderr < lines.length))
    && (exit === undefined || (exit === lines.length - 1 && (stderr === undefined || Number(stderr) < lines.length - 1)))
    && Object.keys(shape).every(key => ["kind", "code", "timedOut", "stderr", "exit"].includes(key));
  return (kind === "read" || kind === "grep" || kind === "find" || kind === "edit" || kind === "sub")
    && (path === undefined || typeof path === "string") && Object.keys(shape).every(key => ["kind", "rows", "path"].includes(key))
    && Array.isArray(rows) && rows.length > 0 && rows.length <= Math.min(256, lines.length)
    && rows.every((row, i) => validRow(row, lines[i] ?? ""));
}

function plain(value: unknown, depth: number): boolean {
  if (depth > 6) return false;
  if (value === null || typeof value === "string" || typeof value === "boolean" || Number.isFinite(value)) return true;
  return (Array.isArray(value) || record(value)) && Object.values(value).every(child => plain(child, depth + 1));
}

function validRow(row: unknown, line: string): boolean {
  if (!Array.isArray(row)) return false;
  const [tag, width, size, date] = row;
  if (tag === "file") return row.length === 2 && typeof width === "string";
  if (tag === "text" || tag === "path") return row.length === 1;
  if (!index(width) || !width || width > line.length) return false;
  if (tag === "find") return row.length === 4 && index(size) && index(date) && width + size + date <= line.length;
  if (tag === "count") return row.length === 2;
  return row.length === 3 && index(size) && size > 0 && ["line", ">", "+", "-", " "].includes(tag)
    && line[width - 1] === "│";
}
