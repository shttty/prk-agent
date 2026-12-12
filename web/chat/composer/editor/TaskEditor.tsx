import { useEffectEvent, useImperativeHandle, useLayoutEffect } from "react";
import type { ComponentProps } from "react";
import { HistoryExtension } from "@lexical/history";
import { PlainTextExtension } from "@lexical/plain-text";
import { ContentEditable } from "@lexical/react/LexicalContentEditable";
import { LexicalExtensionComposer } from "@lexical/react/LexicalExtensionComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $getRoot, $getSelection, $isRangeSelection, $isTextNode, CLEAR_HISTORY_COMMAND, defineExtension, HISTORY_PUSH_TAG } from "lexical";
import { referenceToken } from "../references/reference-token.ts";
import { dequal } from "dequal";
import type { ComposerModel } from "../composer-model-types.ts";
import { $readEditorDraft } from "./read-editor-draft.ts";
import { $restoreEditorDraft } from "./restore-editor-draft.ts";
import { TaskObjectNode } from "./TaskObjectNode.tsx";

const extension = defineExtension({ name: "prk/task-editor", dependencies: [PlainTextExtension, HistoryExtension], nodes: [TaskObjectNode] });
const RESTORE = "prk-restore-draft";

type TaskEditorProps = { model: ComposerModel } & Omit<ComponentProps<typeof ContentEditable>, "placeholder" | "aria-placeholder">;

export function TaskEditor(props: TaskEditorProps) {
  return <LexicalExtensionComposer extension={extension} contentEditable={null}>
    <EditorSurface {...props} />
  </LexicalExtensionComposer>;
}

function EditorSurface({ model, ...props }: TaskEditorProps) {
  const [editor] = useLexicalComposerContext();
  const { composerText, attachedReferences, attachments, selectedSessionId, submitting, nextCursor } = model;
  useImperativeHandle(model.completeReference, () => (value) => {
    editor.update(() => {
      const selection = $getSelection();
      if (!$isRangeSelection(selection) || !selection.isCollapsed()) return;
      const { focus } = selection;
      const node = focus.getNode();
      if (!$isTextNode(node)) return;
      const token = referenceToken(node.getTextContent().slice(0, focus.offset));
      if (!token) return;
      selection.setTextNodeRange(node, token.start, node, focus.offset);
      if (typeof value === "string") selection.insertText(value);
      else selection.insertNodes([TaskObjectNode.create(value)]);
    }, { tag: HISTORY_PUSH_TAG });
  }, [editor]);
  const update = useEffectEvent((dirty: boolean) => {
    const selection = $getSelection();
    if ($isRangeSelection(selection)) {
      const before = selection.clone();
      before.anchor.set($getRoot().getKey(), 0, "element");
      model.setExtensionCursor(before.getTextContent().length);
      const { focus } = selection;
      const node = focus.getNode();
      const prefix = selection.isCollapsed() && $isTextNode(node) ? node.getTextContent().slice(0, focus.offset) : "";
      const token = referenceToken(prefix);
      model.setTrigger(token ? prefix.slice(token.start) : "");
    }
    if (dirty) {
      const draft = $readEditorDraft();
      draft.attachments.push(...attachments.filter((item) => !item.path));
      model.inputChanged(draft);
    }
  });
  useLayoutEffect(() => editor.registerUpdateListener(({ editorState, dirtyElements, dirtyLeaves, tags }) => {
    editorState.read(() => update(!tags.has(RESTORE) && Boolean(dirtyElements.size || dirtyLeaves.size)));
  }), [editor]);
  useLayoutEffect(() => { editor.setEditable(Boolean(selectedSessionId) && !submitting); }, [editor, selectedSessionId, submitting]);
  useLayoutEffect(() => {
    const draft = { draft: composerText, references: attachedReferences, attachments: attachments.filter((item) => item.path) };
    const cursor = nextCursor.current;
    nextCursor.current = undefined;
    // Store publishes are the serializable draft, not a second editor. Do not replace Lexical's selection or IME on echo.
    if (cursor === undefined && editor.getEditorState().read(() => dequal($readEditorDraft(), draft))) return;
    const focused = document.activeElement === editor.getRootElement() || cursor !== undefined;
    editor.update(() => $restoreEditorDraft(draft, cursor, focused), { discrete: true, tag: [RESTORE, HISTORY_PUSH_TAG] });
    if (submitting) editor.dispatchCommand(CLEAR_HISTORY_COMMAND, undefined);
  }, [editor, composerText, attachments, attachedReferences, nextCursor, submitting]);
  return <ContentEditable {...props} className="pi-composer-input" role="textbox" aria-multiline="true" />;
}
