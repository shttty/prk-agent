import { readFileSync } from "node:fs";

export function linuxProcessStart(pid) {
  let stat;
  try { stat = readFileSync(`/proc/${pid}/stat`, "utf8"); }
  catch (error) {
    if (error.code === "ENOENT" || error.code === "ESRCH") return;
    throw error;
  }
  // comm can contain blanks and parentheses; the closing parenthesis precedes field 3.
  const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
  if (fields[0] !== "Z" && fields[0] !== "X") return fields[19];
}
