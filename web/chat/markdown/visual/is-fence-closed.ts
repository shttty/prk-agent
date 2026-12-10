/** Whether a fenced code block's raw markdown slice ends with a matching closing fence. */
export function isFenceClosed(raw: string, value: string): boolean {
  const lines = raw.split(/\r?\n/);
  const open = lines[0]?.match(/^(`{3,}|~{3,})/);
  const fence = open?.[1];
  const last = lines.at(-1);
  if (!fence || last === undefined || lines.length < 2) return false;
  if (value !== "" && lines.length !== value.split(/\r?\n/).length + 2) return false;
  const marker = fence.charAt(0);
  const tail = last.replace(/^[ \t>]*/, "").trimEnd();
  return tail.length >= fence.length && [...tail].every((char) => char === marker);
}
