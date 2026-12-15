import { useTranslation } from "react-i18next";
import { useContext, useEffect, useState } from "react";
import { Text } from "@mantine/core";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import InlineAlert from "../../../design-system/inline-alert/InlineAlert.tsx";
import type { PageApi } from "../../../shell/page/page-types.ts";
import { toFailure } from "../../../shell/page/to-failure.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { joinPath } from "../../../workspace/file-paths/join-path.ts";
import { parentOf } from "../../../workspace/file-paths/parent-of.ts";
import { PresentationContext } from "../../transcript/presentation-context.ts";
import { HtmlPreviewBlock } from "./HtmlPreviewBlock.tsx";

export function HtmlFileSyntaxHighlighter({ node, code, language, components: { Pre, Code } }: SyntaxHighlighterProps) {
  const { t } = useTranslation();
  const { sessionId, target, actions } = useContext(PresentationContext) ?? {};
  const cwd = useWorkbench((state) => sessionId ? state.sessions.get(sessionId)?.cwd : undefined);
  if (node?.properties.dataFenceOpen !== "false") {
    return <HtmlPreviewBlock code={code} language={language} autoPreview fenceOpen Pre={Pre} Code={Code} />;
  }

  // mdast appends one newline to a nonempty code block. Everything else is literal target path text.
  const line = code.replace(/\n$/, "");
  const input = line.trim();
  if (!/\.html?$/i.test(input) || /[\\\p{Cc}\p{Zl}\p{Zp}]/u.test(line) || /^(?:~|\/\/|[a-z][a-z\d+.-]*:)/i.test(input)) {
    return <PreviewError path={input} reason={t("markdown.file.path")} />;
  }
  if (!sessionId || !target || !cwd || !actions) return <PreviewError path={input} reason={t("markdown.file.workspace")} />;
  const path = previewPath(input, cwd);
  // A new key discards both the old iframe and the destination of any outstanding read.
  return <TargetPreview key={JSON.stringify([sessionId, target, path])} api={actions.api} sessionId={sessionId} target={target} path={path} />;
}

function previewPath(input: string, cwd: string) {
  let path = input.startsWith("/") ? "/" : cwd;
  for (const part of input.split("/")) {
    if (!part || part === ".") continue;
    path = part === ".." ? parentOf(path) : joinPath(path, part);
  }
  return path;
}

type TargetPreviewProps = { api: PageApi; sessionId: string; target: string; path: string };

function TargetPreview({ api, sessionId, target, path }: TargetPreviewProps) {
  const { t } = useTranslation();
  const [result, setResult] = useState<{ content: string } | { error: string }>();
  useEffect(() => {
    void api.post<{ content: string }>(`/sessions/${encodeURIComponent(sessionId)}/files/read`, { target, path, format: "text" })
      .then(({ content }) => setResult(content.trim() ? { content } : { error: t("markdown.file.empty") }))
      .catch((cause: unknown) => {
        const { code, message } = toFailure(cause);
        setResult({ error: code === "NOT_FOUND" ? t("markdown.file.missing") : code === "TOO_LARGE" ? t("markdown.file.large", { message }) : message });
      });
  }, [api, sessionId, target, path, t]);
  if (!result) return <Text size="sm" c="dimmed" role="status">{t("markdown.file.loading", { path })}</Text>;
  if ("error" in result) return <PreviewError path={path} reason={result.error} />;
  return <HtmlPreviewBlock code={result.content} autoPreview />;
}

function PreviewError({ path, reason }: { path: string; reason: string }) {
  const { t } = useTranslation();
  return <InlineAlert role="alert" data-visual-error="true">{t("markdown.file.failed")}{path && <> <code>{path}</code></>}{t("markdown.file.separator")}{reason}</InlineAlert>;
}
