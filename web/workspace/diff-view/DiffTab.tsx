import { useTranslation } from "react-i18next";
import { useEditorContext } from "../file-editor/use-editor-context.ts";
import { baseName } from "../file-paths/base-name.ts";
import { CloseButton } from "@mantine/core";
import "./diff-view.css";
import "../file-editor/file-editor.css";
export function DiffTab({ id, path }: { id: string; path: string }) {
  const { t } = useTranslation();
  const { closeTab } = useEditorContext();
  const name = baseName(path);
  return <div className="pi-tab" data-path={path} data-kind="diff" title={t("diff.tab.title", { path })}
    onPointerUp={(event) => { if (event.button === 1) closeTab(id); }}>
    <span className="pi-tab-name">{name}</span>
    <span className="pi-tab-kind" aria-hidden="true">±</span>
    <CloseButton size="xs" className="pi-tab-close" data-action="close-tab" aria-label={t("diff.tab.close", { name })} onPointerDown={(event) => event.preventDefault()} onKeyDown={(event) => event.stopPropagation()} onClick={(event) => { event.stopPropagation(); event.preventDefault(); closeTab(id); }} />
  </div>;
}
