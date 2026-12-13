import type { Segment } from "../code-types.ts";

// git status --short quotes whitespace in paths; only a rename or copy has two paths.
const path = /(?:[^\s"\\]+|"(?:[^"\\\r\n]|\\.)+")/.source;
const singlePath = new RegExp(String.raw`^(?: [AMTDm?]|[MTA][ MTDm?]|D |DD|AU|UD|UA|DU|AA|UU|\?\?|!!) ${path}\r?$`);
const renameOrCopy = new RegExp(String.raw`^(?: [RC]|[RC][ MTDm?]) ${path} -> ${path}\r?$`);

export function gitStatusLine(line: string): Segment[] | undefined {
  if (!singlePath.test(line) && !renameOrCopy.test(line)) return;
  // Keep directory components together without adding wrap characters to the copied path.
  const parts = line.slice(3).split(/(?<=\/)/).map<Segment>(part => [part, "pi-git-path"]);
  return [statusColumn(line.charAt(0)), statusColumn(line.charAt(1)), [" ", ""], ...parts];
}

function statusColumn(code: string): Segment {
  if (code === " ") return [code, ""];
  if (code === "!") return [code, "pi-git-ignored"];
  if ("AC?".includes(code)) return [code, "pi-git-added"];
  if (code === "D") return [code, "pi-git-deleted"];
  if (code === "U") return [code, "pi-git-unmerged"];
  return [code, "pi-git-modified"];
}
