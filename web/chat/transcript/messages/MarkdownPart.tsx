import { useContext, useState } from "react";
import { useAui } from "@assistant-ui/react";
import { TurnContext } from "../turns/turn-context.ts";
import { partIndex } from "../part-index.ts";
import type { TextMessagePartProps } from "@assistant-ui/react";
import { MarkdownTextPrimitive } from "@assistant-ui/react-markdown";
import { FormulaSpan } from "../../markdown/FormulaSpan.tsx";
import { safeUrl } from "../../markdown/safe-url.ts";
import { SafeLink } from "../../markdown/SafeLink.tsx";
import { SafeImage } from "../../markdown/SafeImage.tsx";
import { MarkdownSyntaxHighlighter } from "../../markdown/MarkdownSyntaxHighlighter.tsx";
import { settledBlocksPlugin } from "../../markdown/settled-blocks-plugin.ts";
import { annotateVisualFences } from "../../markdown/visual/annotate-visual-fences.ts";
import { MarkdownRunning } from "../../markdown/visual/markdown-running.ts";
import { assistantMarkdownLanguages, visualMarkdownLanguages } from "../../markdown/visual/visual-markdown-languages.ts";
import { markdownPlugins } from "./markdown-plugins.ts";
import { CodeHeader } from "./CodeHeader.tsx";
type MarkdownPartProps = Pick<TextMessagePartProps, "status"> & { allowImages?: boolean; preprocess?: (text: string) => string };
export function MarkdownPart({ status, allowImages = true, preprocess }: MarkdownPartProps) {
  // One parser cache per text part: while it streams, only its last block is parsed again.
  const [plugins] = useState(() => [...markdownPlugins, settledBlocksPlugin(), annotateVisualFences]);
  const message = useContext(TurnContext);
  const index = partIndex(useAui());
  const part = index === undefined ? undefined : message?.content[index];
  const assistantText = message?.role === "assistant" && part?.type === "text";
  const source = assistantText ? part.entryId : message?.metadata.custom.entryId;
  const previewFiles = assistantText && !part.interrupted && status.type !== "incomplete";
  const containerProps = { role: "group", "data-aui-quote-selectable": "true", "data-quote-role": message?.metadata.custom.peerMessage ? "peer" : message?.role,
    "data-quote-entry": source, "data-quote-session": message?.metadata.custom.entrySessionId };
  return (
    <MarkdownRunning value={status.type === "running"}>
      <MarkdownTextPrimitive
        className="pi-markdown markdown"
        containerProps={containerProps}
        smooth={status.type === "running"}
        preprocess={preprocess}
        urlTransform={transformUrl}
        remarkPlugins={plugins}
        components={{ span: FormulaSpan, a: SafeLink, img: allowImages ? SafeImage : HiddenImage, CodeHeader, SyntaxHighlighter: MarkdownSyntaxHighlighter }}
        componentsByLanguage={previewFiles ? assistantMarkdownLanguages : visualMarkdownLanguages}
      />
    </MarkdownRunning>
  );
}

function HiddenImage() { return null; }

function transformUrl(value: string, key: string) { return key === "src" ? value : safeUrl(value); }
