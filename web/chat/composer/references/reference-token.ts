export function referenceToken(value: string) {
  const match = /(?:^|\s)(@@?)([^\s@]*)$/.exec(value);
  if (!match) return null;
  const token = match[0].trimStart();
  return { session: match[1] === "@@", query: match[2] ?? "", start: value.length - token.length };
}
