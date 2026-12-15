import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { FileStore, OpenFile } from "../file-store/file-store-types.ts";
import remarkGfm from "remark-gfm";
import { codeHighlighters } from "../../chat/code/code-highlighters.js";
import { syntaxHighlighting } from "@codemirror/language";
import { useLanguage } from "./use-language.ts";
import { useCallback, useMemo } from "react";
import { isPython } from "../../chat/code/is-python.ts";
import { pythonEditor } from "./python-editor.ts";
import { Loader } from "@mantine/core";
import { Text } from "@mantine/core";
import { Group } from "@mantine/core";
import { Button } from "@mantine/core";
import { SegmentedControl } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import ReactMarkdown from "react-markdown";
import CodeMirror, { oneDarkTheme } from "@uiw/react-codemirror";
import { STALE_NOTICE } from "../file-store/stale-notice.ts";
export const markdownPlugins = [remarkGfm];

export const highlightExtensions = codeHighlighters.map((highlighter) => syntaxHighlighting(highlighter));
const basicSetup = { foldGutter: true, highlightActiveLine: true, syntaxHighlighting: false };

type FileBodyProps = { store: FileStore; file: OpenFile; scheme: "light" | "dark" };

export function FileBody({ store, file, scheme }: FileBodyProps) {
  const { t } = useTranslation();
  const language = useLanguage(file.name);
  const python = useMemo(() => isPython({ filename: file.name }) ? pythonEditor(scheme) : null, [file.name, scheme]);
  const extensions = useMemo(() => [language ?? [], python ?? highlightExtensions], [language, python]);
  // uiw's "dark" includes a second syntax highlighter, even with basicSetup.syntaxHighlighting off.
  const theme = python && scheme === "dark" ? oneDarkTheme : scheme;
  const onChange = useCallback((value: string) => store.edit(file.path, value), [store, file.path]);
  if (file.loading) return <div className="pi-file-empty"><Loader size="sm" /></div>;
  const retargeted = file.retargeted === true;
  // A document read from the previous execution target stays on screen even when reading it again fails: its text may be the only copy.
  if (file.error && !retargeted) return <div className="pi-file-empty"><InlineAlert>{file.error}</InlineAlert></div>;
  const notices = retargeted ? <>
    <InlineAlert id="file-retargeted" color="yellow" role="alert" m="xs" flex="none">
      <Text size="xs">{t(STALE_NOTICE)}</Text>
      {file.content !== file.original ? <Text size="xs">{t("files.body.discard")}</Text> : null}
      <Group gap={6} mt={6}><Button data-action="reload-file" size="compact-xs" variant="default" onClick={() => void store.load(file.path)}>{t("files.body.reload")}</Button></Group>
    </InlineAlert>
    {file.error ? <InlineAlert id="file-reload-error" m="xs" flex="none">{file.error}</InlineAlert> : null}
  </> : null;
  const shown = (content: ReactNode) => (retargeted ? <div className="pi-file-body">{notices}{content}</div> : content);
  if (file.kind === "image") return shown(<div className="pi-file-image"><img src={`data:${file.mimetype || "image/png"};base64,${file.content.replace(/\s/g, "")}`} alt={file.name} /></div>);
  if (file.kind === "binary") return shown(<div className="pi-file-empty">{t("files.body.binary")}</div>);
  const preview = file.kind === "markdown" && file.view === "preview";
  return <div className="pi-file-body" onKeyDown={(event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void store.save(file.path); }
  }}>
    {notices}
    {file.conflict ? <InlineAlert id="file-conflict" color="yellow" role="alert" m="xs" flex="none">
      <Text size="xs">{t("files.body.conflict")}</Text>
      <Group gap={6} mt={6}><Button data-action="reload-file" size="compact-xs" variant="default" onClick={() => void store.load(file.path)}>{t("files.body.reloadConflict")}</Button><Button data-action="overwrite-file" size="compact-xs" color="red" variant="light" onClick={() => void store.save(file.path, true)}>{t("files.body.overwrite")}</Button></Group>
    </InlineAlert> : null}
    {file.kind === "markdown" ? <div className="pi-file-toolbar">
      <SegmentedControl size="xs" value={file.view} onChange={(view: string) => store.setView(file.path, view)} data={[{ value: "preview", label: t("files.body.preview") }, { value: "source", label: t("files.body.source") }]} />
    </div> : null}
    {preview
      ? <div className="pi-file-markdown pi-markdown"><ReactMarkdown remarkPlugins={markdownPlugins}>{file.content}</ReactMarkdown></div>
      : <CodeMirror className="pi-file-editor" value={file.content} theme={theme} extensions={extensions} editable={file.writable !== false} onChange={onChange}
        basicSetup={basicSetup} aria-label={t("files.body.edit", { path: file.path })} />}
  </div>;
}
