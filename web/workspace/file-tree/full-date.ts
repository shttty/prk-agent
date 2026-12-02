const two = (value: number) => String(value).padStart(2, "0");

/** Local `YYYY-MM-DD HH:MM`. */
export function fullDate(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}
