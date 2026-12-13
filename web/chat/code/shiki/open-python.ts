import { connectHighlighter } from "../connect-highlighter.ts";
import type { PythonLine, PythonScheme, PythonSnapshot } from "./python-types.ts";
import { replaceRows } from "./replace-rows.ts";

export function openPython(scheme: PythonScheme, receive: (snapshot: PythonSnapshot) => void) {
  let revision = 0;
  const lines: PythonLine[] = [[]];
  const channel = connectHighlighter(reply => {
    if ("log" in reply) return;
    // Every delta builds on the previous one. Only publish the newest version, sharing unchanged rows.
    replaceRows(lines, reply.fromLine, reply.toLine, reply.lines);
    if (reply.revision === revision) {
      receive({ revision, lines: lines.slice(), foreground: reply.foreground, background: reply.background });
    }
  });
  return {
    replace(from: number, to: number, text: string) {
      channel.send({ revision: ++revision, scheme, from, to, text });
      return revision;
    },
    close: channel.close,
  };
}
