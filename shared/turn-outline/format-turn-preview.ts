type PreviewContent = string | readonly { readonly type?: unknown; readonly text?: unknown }[] | null | undefined;

/**
 * Space-join text blocks, collapse whitespace, and cap at `limit` Unicode code points with a trailing ellipsis.
 * Streams code points without copying or regex-scanning oversized blocks.
 */
export function formatTurnPreview(content: PreviewContent, limit: number): string {
  if (limit <= 0 || !content) return "";
  const pieces: string[] = [];
  if (typeof content === "string") {
    pieces.push(content);
  } else if (Array.isArray(content)) {
    for (const block of content) {
      if (block && block.type === "text" && typeof block.text === "string" && block.text) pieces.push(block.text);
    }
  }
  const chars: string[] = [];
  let pendingSpace = false;
  let clipped = false;
  for (const piece of pieces) {
    if (chars.length > 0) pendingSpace = true;
    for (const ch of piece) {
      if (/\s/.test(ch)) {
        if (chars.length > 0) pendingSpace = true;
        continue;
      }
      if (pendingSpace) {
        if (chars.length === limit) { clipped = true; break; }
        chars.push(" ");
        pendingSpace = false;
      }
      if (chars.length === limit) { clipped = true; break; }
      chars.push(ch);
    }
    if (clipped) break;
  }
  if (!clipped) return chars.join("");
  let end = Math.max(0, limit - 1);
  while (end > 0 && chars[end - 1] === " ") end -= 1;
  return `${chars.slice(0, end).join("")}…`;
}
