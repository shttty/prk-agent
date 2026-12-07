export function boundNotificationText(text: string, limit: number): string {
  let count = 0;
  let end = 0;
  let beforeLast = 0;
  for (const character of text) {
    if (count === limit) return `${text.slice(0, beforeLast)}…`;
    count++;
    beforeLast = end;
    end += character.length;
  }
  return text;
}
