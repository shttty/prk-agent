import type { TabNode } from "flexlayout-react";
import { FileTab } from "../../workspace/file-editor/FileTab.tsx";
import { DiffTab } from "../../workspace/diff-view/DiffTab.tsx";
import { PromptTab } from "../../workspace/prompt-view/PromptTab.tsx";
import { TerminalTab } from "../../workspace/terminal/TerminalTab.tsx";
import { FILE_COMPONENT, DIFF_COMPONENT, PROMPT_COMPONENT, TERMINAL_COMPONENT } from "../../workspace/editor-layout/editor-layout-constants.ts";
import { tabParams } from "./grid/tab-params.ts";

export function StageTab({ node }: { node: TabNode }) {
  const id = node.getId();
  const { path, name } = tabParams(node);
  switch (node.getComponent()) {
    case FILE_COMPONENT: return path && <FileTab id={id} path={path} />;
    case DIFF_COMPONENT: return path && <DiffTab id={id} path={path} />;
    case PROMPT_COMPONENT: return <PromptTab id={id} />;
    case TERMINAL_COMPONENT: return name && <TerminalTab name={name} />;
    default: return null;
  }
}
