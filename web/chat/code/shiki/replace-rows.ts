// Move only a displaced suffix; spreading an entire paste into splice can exceed the argument limit.
export function replaceRows<T>(rows: T[], from: number, to: number, replacement: readonly T[]) {
  const end = from + replacement.length;
  if (end > to) rows.length += end - to;
  if (end !== to) rows.copyWithin(end, to);
  if (end < to) rows.length -= to - end;
  for (const [index, row] of replacement.entries()) rows[from + index] = row;
}
