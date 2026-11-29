import { ATTACHMENT_REFERENCE } from "./attachment-reference-constants.ts";

/** Separates the attachment lines of a user message from its text; only lines of exactly the PRK format count. */
export function splitAttachmentReferences(message: string): { text: string; paths: string[] } {
  const paths: string[] = [];
  const kept = message.split("\n").filter((line) => {
    const path = referencePath(line);
    if (path !== undefined) paths.push(path);
    return path === undefined;
  });
  return { text: paths.length ? kept.join("\n").trimEnd() : message, paths };
}

function referencePath(line: string): string | undefined {
  const quoted = ATTACHMENT_REFERENCE.exec(line)?.[1];
  if (quoted === undefined) return undefined;
  try {
    const path: unknown = JSON.parse(quoted);
    return typeof path === "string" && path.startsWith("/") ? path : undefined;
  } catch { return undefined; }
}
