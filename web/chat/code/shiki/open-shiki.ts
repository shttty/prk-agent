import type { BundledLanguage } from "shiki/langs";
import { connectHighlighter } from "../connect-highlighter.ts";
import type { ShikiLine, ShikiScheme, ShikiSnapshot } from "./shiki-types.ts";
import { replaceRows } from "./replace-rows.ts";

export function openShiki(language: BundledLanguage, scheme: ShikiScheme, receive: (snapshot: ShikiSnapshot) => void) {
  let revision = 0;
  const lines: ShikiLine[] = [[]];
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
      channel.send({ revision: ++revision, language, scheme, from, to, text });
      return revision;
    },
    close: channel.close,
  };
}
