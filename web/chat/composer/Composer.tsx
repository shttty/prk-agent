import "./composer.css";
import { Box } from "@mantine/core";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { Textarea } from "@mantine/core";
import { VisuallyHidden } from "@mantine/core";
import { Menu } from "@mantine/core";
import { Tooltip } from "@mantine/core";
import { Kbd } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { IconPlus } from "@tabler/icons-react";
import { IconPaperclip } from "@tabler/icons-react";
import { IconSlash } from "@tabler/icons-react";
import { IconSearch } from "@tabler/icons-react";
import { IconMessages } from "@tabler/icons-react";
import { IconKeyboard } from "@tabler/icons-react";
import { IconPlayerStopFilled } from "@tabler/icons-react";
import { IconArrowUp } from "@tabler/icons-react";
import { ComposerPrimitive } from "@assistant-ui/react";
import { AttachmentChips } from "./attachments/AttachmentChips.tsx";
import { MAX_TEXT } from "./composer-constants.ts";
import { CommandMenu } from "./commands/CommandMenu.tsx";
import { QUEUE_LABELS } from "./composer-constants.ts";
import { QUEUE_SHORT } from "./composer-constants.ts";
import { ExtensionCompletionMenu } from "./extension-completion/ExtensionCompletionMenu.tsx";
import { ReferenceMenu } from "./references/ReferenceMenu.tsx";
import { ReferenceChips } from "./references/ReferenceChips.tsx";
import { useSessionReferenceDrop } from "./references/use-session-reference-drop.ts";
import "./references/session-reference-drop.css";
import { ComposerExpandButton } from "./ComposerExpandButton.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useStopTarget } from "../../workbench/subscription/use-stop-target.js";
import { useElementSize } from "@mantine/hooks";
import { useMediaQuery } from "@mantine/hooks";
import { ComposerSettings } from "./meta/ComposerSettings.tsx";
import { isImeGuarded } from "./ime-guard.ts";
import { useEscStop } from "./use-esc-stop.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { ComposerModel } from "./composer-model-types.ts";
import type { ComposerTier } from "./meta/composer-tier.ts";
import type { KeyboardEvent } from "react";
/** The composer form; ComposerDock owns its state and passes it as `model`. */
export function Composer({ actions, model }: { actions: ChatActions; model: ComposerModel }) {
  const { submitDraft, busy, commandMenuOpen, candidateOptions, candidateIndex, selectCandidate, setCandidateIndex, setHelpCommand, referenceMenuOpen, references, referenceIndex, plainSuggested, commandElsewhere, unknownControl, normalizedComposerText, plainMode, setPlainMode, replaceReference, attach, attachments, attachedReferences, status, connected, queueMode, composerText, inputChanged, setExtensionCursor, composingRef, compositionEndAtRef, setComposition, uploadFiles, resumable, sleeping, selectedSessionId, uiLoading, handleInputKeyDown, setComposerValue, findCurrentPage, setShortcutsOpen, cancelling, hasDraft, submitting, otherQueue, compacting, autoCompacting, expanded, setExpanded } = model;
  const sessionDrop = useSessionReferenceDrop({ actions, references: attachedReferences, selectedSessionId, editable: Boolean(selectedSessionId) && !submitting, uploadFiles });
  const stopTarget = useStopTarget();
  const stopping = useWorkbench((state) => state.session.pending.has("stopping"));
  const promptKey = useWorkbench((state) => (state.session.extensionUi?.prompts ?? []).map((prompt) => prompt.id).join("|"));
  const canStop = Boolean(stopTarget && connected && !cancelling && !stopping);
  const footer = useElementSize();
  const phone = useMediaQuery("(max-width: 700px)", false, { getInitialValueInEffect: false });
  // Row width in px (0 before the first measurement) decides which settings are shown or shortened beside "+" and send:
  // it switches content, not position, so layout components cannot replace it.
  const tier: ComposerTier = phone ? "phone" : !footer.width || footer.width >= 640 ? "full" : footer.width >= 480 ? "short" : footer.width >= 380 ? "tight" : "folded";
  const onStop = () => { if (canStop) void actions.cancelOperation(stopTarget); };
  const escStop = useEscStop({ canStop, stopTarget, promptKey, onStop });
  const onStopClick = () => { escStop.disarm(); onStop(); };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Escape") return submitting ? undefined : handleInputKeyDown(event);
    if (event.defaultPrevented || isImeGuarded({ composing: composingRef.current, compositionEndAt: compositionEndAtRef.current, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode })) return;
    if ([...document.querySelectorAll('[role="dialog"], [data-portal] [role="menu"], .mantine-Popover-dropdown, [data-prompt-kind]')].some((node) => node.checkVisibility({ visibilityProperty: true }))) {
      escStop.disarm();
      return;
    }
    handleInputKeyDown(event);
    if (event.defaultPrevented) {
      escStop.disarm();
      return;
    }
    if (!event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey && canStop && escStop.pressEscape()) {
      event.preventDefault();
    }
  };
  return (
    <ComposerPrimitive.Root id="composer-form" className="pi-composer composer" onSubmit={submitDraft} data-busy={busy ? "true" : undefined} data-expanded={expanded ? "true" : undefined} data-esc-stop-armed={escStop.armed ? "true" : undefined}>
              <ExtensionCompletionMenu model={model} />
              {commandMenuOpen ? <CommandMenu candidates={candidateOptions} activeIndex={candidateIndex} onSelect={selectCandidate} onHover={setCandidateIndex} onHelp={setHelpCommand} /> : null}
              <ReferenceMenu model={model} />
              {escStop.armed ? <Group className="pi-composer-hint pi-esc-stop-hint" gap={6} wrap="nowrap" role="status" aria-live="polite" data-esc-stop-armed="true">
                <Text size="xs">再按一次 <Kbd size="xs">Esc</Kbd> 停止任务</Text>
              </Group> : null}
              {plainSuggested ? <Group className="pi-composer-hint" gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed">{commandElsewhere || (unknownControl ? `没有 ${normalizedComposerText.split(/\s/)[0]} 这个命令。` : "这段开头会被当作原生输入。")}</Text>
                <Button id="send-as-plain" type="button" variant={plainMode ? "filled" : "subtle"} size="compact-xs" onClick={() => setPlainMode((value) => !value)} aria-pressed={plainMode}>按普通文本发送</Button>
              </Group> : null}
              <ReferenceChips references={attachedReferences} onReplace={replaceReference} onRemove={(index) => actions.setReferences(attachedReferences.filter((_, itemIndex) => itemIndex !== index))} />
              <AttachmentChips attachments={attachments} onRemove={(id) => actions.setAttachments((current) => current.filter((attachment) => attachment.id !== id))} />
              {attach.error ? <InlineAlert className="pi-upload-error">{attach.error}</InlineAlert> : null}
              <Group align="flex-start" gap={4} wrap="nowrap">
              <Box pos="relative" flex={1} miw={0} data-session-drop={sessionDrop.active || undefined}>
              <ComposerPrimitive.Input
                asChild
                id="composer"
                data-status={status}
                data-sending={submitting ? true : undefined}
                readOnly={submitting}
                data-queue={queueMode}
                value={composerText}
                onFocus={sleeping ? () => void actions.wakeSession() : undefined}
                onChange={(event) => {
                  if (sleeping) void actions.wakeSession();
                  inputChanged(event);
                }}
                onSelect={(event) => setExtensionCursor(event.currentTarget.selectionStart)}
                onCompositionStart={() => { composingRef.current = true; compositionEndAtRef.current = 0; setComposition(true); }}
                onCompositionEnd={() => { composingRef.current = false; compositionEndAtRef.current = performance.now(); setComposition(false); }}
                onPaste={(event) => { const files = [...(event.clipboardData?.files || [])]; if (files.length) { event.preventDefault(); void uploadFiles(files); } }}
                onDrop={sessionDrop.onDrop}
                onDragOver={sessionDrop.onDragOver}
                onDragLeave={sessionDrop.onDragLeave}
                maxLength={MAX_TEXT}
                placeholder={expanded ? "回车换行，点发送按钮发送" : resumable ? "发消息即恢复执行环境" : sleeping ? "会话休眠中，输入时自动唤醒" : compacting ? "压缩中，结束后可发送" : autoCompacting ? `压缩中，发送会${QUEUE_LABELS[queueMode]}` : busy ? `运行中，发送会${QUEUE_LABELS[queueMode]}` : "发消息，/ 调出命令，@ 文件，@@ 会话"}
                // Stays enabled while plugin UI initializes, like the thread's isDisabled (Chat.tsx); only sending waits for it.
                disabled={!selectedSessionId}
                submitMode="none"
                spellCheck={false}
                cancelOnEscape={false}
                autoFocus={false}
                onKeyDown={onKeyDown}
                aria-label="发送给助手的任务"
                aria-controls={referenceMenuOpen ? "native-reference-list" : "native-candidate-list"}
                aria-activedescendant={referenceMenuOpen && references[referenceIndex] ? `native-reference-option-${referenceIndex}` : undefined}
                aria-expanded={commandMenuOpen || referenceMenuOpen}
              >
                <Textarea rows={1} className="pi-composer-input" />
              </ComposerPrimitive.Input>
              {sessionDrop.active && <Text role="status" className="pi-session-drop-hint" size="sm" fw={600}>松开引用该会话</Text>}
              </Box>
              <ComposerExpandButton expanded={expanded} onExpandedChange={setExpanded} />
              </Group>
              <Group ref={footer.ref} className="pi-composer-footer composer-footer" gap={6} wrap="nowrap">
                <VisuallyHidden id="input-count">{composerText.length} / {MAX_TEXT}</VisuallyHidden>
                <input {...attach.inputProps} />
                {/* Menu.Target overwrites its child's id with the menu id, so the stable id lives on Menu. */}
                <Menu id="composer-add" position="top-start" offset={8} withinPortal shadow="md" width={220}>
                  <Menu.Target>
                    <ActionIcon className="pi-composer-add" type="button" variant="subtle" radius="xl" size={34} disabled={!selectedSessionId} aria-label="添加"><IconPlus size={18} stroke={1.8} /></ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item id="upload-attachment" leftSection={<IconPaperclip size={16} stroke={1.7} />} onClick={() => attach.open()}>添加图片或文件</Menu.Item>
                    <Menu.Item leftSection={<IconSlash size={16} stroke={1.7} />} onClick={() => { setComposerValue("/"); window.setTimeout(() => document.getElementById("composer")?.focus(), 0); }}>命令</Menu.Item>
                    <Menu.Item id="reference-session" leftSection={<IconMessages size={16} stroke={1.7} />} disabled={submitting} onClick={() => {
                      setComposerValue(`${composerText}${composerText && !/\s$/.test(composerText) ? " " : ""}@@`);
                      window.setTimeout(() => document.getElementById("composer")?.focus(), 0);
                    }}>引用会话</Menu.Item>
                    <Menu.Item id="find-current-page" leftSection={<IconSearch size={16} stroke={1.7} />} onClick={findCurrentPage}>查找当前页</Menu.Item>
                    <Menu.Item id="open-shortcuts" leftSection={<IconKeyboard size={16} stroke={1.7} />} onClick={() => setShortcutsOpen(true)}>快捷键</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <ComposerSettings actions={actions} tier={tier} />
                <Group gap={6} wrap="nowrap">
                  {busy || stopTarget?.cell ? <Tooltip label="停止任务" openDelay={400}><ActionIcon id="cancel-operation" className="pi-composer-stop" type="button" variant="filled" radius="xl" size={34} onClick={onStopClick} disabled={!canStop} aria-label="停止任务"><IconPlayerStopFilled size={14} /></ActionIcon></Tooltip> : null}
                  {busy && !compacting
                    ? <Button id="send-message" className={`pi-composer-send is-queue${hasDraft ? "" : " is-idle-hidden"}`} type="submit" radius="xl" size="compact-md" loading={submitting} rightSection={<IconArrowUp size={15} stroke={2} />} disabled={!hasDraft || !selectedSessionId || submitting || uiLoading || (referenceMenuOpen && model.referenceCandidates.loading)} aria-label="发送消息" title={`Enter ${QUEUE_LABELS[queueMode]} · Ctrl+Enter ${QUEUE_LABELS[otherQueue]}`} data-queue={queueMode}>{QUEUE_SHORT[queueMode]}</Button>
                    : <ActionIcon id="send-message" className="pi-composer-send" type="submit" variant="filled" radius="xl" size={34} loading={submitting} disabled={compacting || !hasDraft || !selectedSessionId || submitting || uiLoading || (referenceMenuOpen && model.referenceCandidates.loading)} aria-label="发送消息" title="发送（Enter）"><IconArrowUp size={18} stroke={2} /></ActionIcon>}
                </Group>
              </Group>
            </ComposerPrimitive.Root>
  );
}
