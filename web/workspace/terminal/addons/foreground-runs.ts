import type { IBufferCell, IBufferLine } from "@xterm/xterm";
import type { Segment } from "../../../chat/code/code-types.ts";

export type ScreenLine = { text: string; parts: { row: number; line: IBufferLine; length: number }[] };
export type Run = { x: number; width: number; foregroundColor: string };

// Token offsets are UTF-16, xterm offsets are columns. A token can span several wrapped rows.
export function foregroundRuns(
  { parts }: ScreenLine, tokens: Segment[], cell: IBufferCell, colorOf: (name: string) => string | undefined,
  rows: Map<number, Run[]>,
) {
  let index = 0;
  let offset = 0;
  for (const { row, line, length } of parts) {
    const runs: Run[] = [];
    let x = 0;
    let pos = 0;
    while (pos < length && line.getCell(x, cell)) {
      let token = tokens[index];
      while (token && offset >= token[0].length) {
        offset -= token[0].length;
        token = tokens[++index];
      }
      if (!token) break;
      const width = cell.getWidth() || 1;
      const size = cell.getChars().length || 1;
      if (offset + size <= token[0].length && cell.isFgDefault() && cell.isBgDefault() && !cell.isInverse() && !cell.isInvisible()) {
        const foregroundColor = colorOf(token[1]);
        if (foregroundColor) {
          const last = runs.at(-1);
          if (last && last.foregroundColor === foregroundColor && last.x + last.width === x) last.width += width;
          else runs.push({ x, width, foregroundColor });
        }
      }
      x += width;
      pos += size;
      offset += size;
    }
    if (runs.length) rows.set(row, runs);
  }
}
