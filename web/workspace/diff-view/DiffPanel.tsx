import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import type { DiffReply } from "../file-editor/editor-types.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useEditorContext } from "../file-editor/use-editor-context.ts";
import { useTerminalContext } from "../terminal/use-terminal-context.ts";
import { rowsOf } from "./rows-of.ts";
import { baseName } from "../file-paths/base-name.ts";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { Loader } from "@mantine/core";
import { Badge } from "@mantine/core";
import { Button } from "@mantine/core";
import { DiffBlock } from "../../chat/code/DiffBlock.jsx";
import { IconRefresh } from "@tabler/icons-react";
import "./diff-view.css";
import "../file-editor/file-editor.css";
type DiffResult = { status: "idle" | "loading" } | { status: "ok"; reply: DiffReply } | { status: "error"; message: string };
const lastDiff = new Map<string, DiffReply>();

type DiffPanelProps = { id: string; path: string; visible: boolean };

export function DiffPanel({ path, visible }: DiffPanelProps) {
  const { sessionId } = useTerminalContext();
  const key = useWorkbench((state) => {
    const row = state.sessions.get(sessionId);
    return JSON.stringify([sessionId, row?.target, row?.cwd, path]);
  });
  return <DiffContent key={key} cacheKey={key} path={path} visible={visible} />;
}

function DiffContent({ cacheKey, path, visible }: { cacheKey: string; path: string; visible: boolean }) {
  const { t } = useTranslation();
  const { loadDiff } = useEditorContext();
  const [result, setResult] = useState<DiffResult>(() => {
    const reply = lastDiff.get(cacheKey);
    return reply ? { status: "ok", reply } : { status: "idle" };
  });
  const [serial, setSerial] = useState(0);
  // Read when first on screen (a tab restored behind another one waits) and again on request.
  useEffect(() => {
    if (!visible) return undefined;
    let live = true;
    setResult((current) => (current.status === "ok" ? current : { status: "loading" }));
    loadDiff(path).then((reply) => {
      if (!live) return;
      lastDiff.set(cacheKey, reply);
      setResult({ status: "ok", reply });
    }).catch((error) => { if (live) setResult({ status: "error", message: error instanceof Error ? error.message : t("diff.panel.failed") }); });
    return () => { live = false; };
  }, [cacheKey, loadDiff, path, visible, serial, t]);
  const diff = useMemo(() => (result.status === "ok" ? rowsOf(result.reply) : null), [result]);
  return <section className="pi-file pi-diff" data-path={path} data-status={result.status} data-source={result.status === "ok" ? result.reply.kind : undefined} aria-label={t("diff.panel.label", { name: baseName(path) })}>
    <div className="pi-diff-body">
      {result.status === "error" ? <div className="pi-file-empty"><InlineAlert>{result.message}</InlineAlert></div>
        : result.status !== "ok" ? <div className="pi-file-empty"><Loader size="sm" /></div>
        : diff ? <DiffBlock diff={diff} query={{ filename: path }} limit={Number.MAX_SAFE_INTEGER} />
        : <div className="pi-file-empty" data-empty="true">{t("diff.panel.empty")}</div>}
    </div>
    <div className="pi-file-status">
      <span className="pi-file-status-path">{path}</span>
      {result.status === "ok" && result.reply.truncated ? <Badge component="span" variant="light" color="yellow" size="sm" tt="none">{t("diff.panel.truncated")}</Badge> : null}
      {diff ? <span className="pi-diff-counts"><span className={diff.add > 0 ? "is-add" : "is-zero"}>+{diff.add}</span> <span className={diff.del > 0 ? "is-del" : "is-zero"}>-{diff.del}</span></span> : null}
      <Button data-action="reload-diff" size="compact-xs" variant="subtle" leftSection={<IconRefresh size={12} />} loading={result.status === "loading"} onClick={() => setSerial((value) => value + 1)}>{t("diff.panel.refresh")}</Button>
    </div>
  </section>;
}
