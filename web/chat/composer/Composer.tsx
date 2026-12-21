import { useTranslation } from "react-i18next";
import "./composer.css";
import { Box } from "@mantine/core";
import { Text } from "@mantine/core";
import { Button } from "@mantine/core";
import { Group } from "@mantine/core";
import { ActionIcon } from "@mantine/core";
import { QuoteRail } from "./editor/QuoteRail.tsx";
import { TaskEditor } from "./editor/TaskEditor.tsx";
import { VisuallyHidden } from "@mantine/core";
import { Menu } from "../../design-system/overlay/Menu.tsx";
import { COMPOSER_SHEET } from "./composer-menu-constants.ts";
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
import { useSessionReferenceDrop } from "./references/use-session-reference-drop.ts";
import "./references/session-reference-drop.css";
import { ComposerExpandButton } from "./ComposerExpandButton.tsx";
import { useWorkbench } from "../../workbench/subscription/use-workbench.ts";
import { useStopTarget } from "../../workbench/subscription/use-stop-target.js";
import { useElementSize } from "@mantine/hooks";
import { useMediaQuery } from "@mantine/hooks";
import { ComposerActivity } from "./ComposerActivity.tsx";
import { ComposerSettings } from "./meta/ComposerSettings.tsx";
import { isImeGuarded } from "./ime-guard.ts";
import { useEscStop } from "./use-esc-stop.ts";
import type { ChatActions } from "../thread/chat-actions-types.ts";
import type { ComposerModel } from "./composer-model-types.ts";
import type { ComposerTier } from "./meta/composer-tier.ts";
import type { KeyboardEvent } from "react";
/** The composer form; ComposerDock owns its state and passes it as `model`. */
export function Composer({ actions, model }: { actions: ChatActions; model: ComposerModel }) {
  const { t } = useTranslation();
  const { submitDraft, busy, commandMenuOpen, candidateOptions, candidateIndex, selectCandidate, setCandidateIndex, setHelpCommand, referenceMenuOpen, references, referenceIndex, plainSuggested, commandElsewhere, unknownControl, normalizedComposerText, plainMode, setPlainMode, attach, attachments, attachedReferences, status, connected, queueMode, composerText, composingRef, compositionEndAtRef, setComposition, uploadFiles, resumable, sleeping, selectedSessionId, uiLoading, handleInputKeyDown, setComposerValue, findCurrentPage, setShortcutsOpen, cancelling, hasDraft, submitting, otherQueue, compacting, autoCompacting, expanded, setExpanded } = model;
  const sessionDrop = useSessionReferenceDrop({ actions, references: attachedReferences, selectedSessionId, editable: Boolean(selectedSessionId) && !submitting, uploadFiles });
  const stopTarget = useStopTarget();
  const stopping = useWorkbench((state) => state.session.pending.has("stopping"));
  const promptKey = useWorkbench((state) => (state.session.extensionUi?.prompts ?? []).map((prompt) => prompt.id).join("|"));
  const canStop = Boolean(stopTarget && connected && !cancelling && !stopping);
  const sendDisabled = model.waitingForSession || compacting || !hasDraft || !selectedSessionId || submitting || uiLoading || (referenceMenuOpen && model.referenceCandidates.loading);
  const waitingTitle = model.waitingForSession ? t("composer.input.waitingTitle") : undefined;
  const footer = useElementSize();
  const phone = useMediaQuery("(max-width: 700px)", false, { getInitialValueInEffect: false });
  // Row width in px (0 before the first measurement) decides which settings are shown or shortened beside "+" and send:
  // it switches content, not position, so layout components cannot replace it.
  const tier: ComposerTier = phone ? "phone" : !footer.width || footer.width >= 640 ? "full" : footer.width >= 480 ? "short" : footer.width >= 380 ? "tight" : "folded";
  const onStop = () => { if (canStop) void actions.cancelOperation(stopTarget); };
  const escStop = useEscStop({ canStop, stopTarget, promptKey, onStop });
  const onStopClick = () => { escStop.disarm(); onStop(); };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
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
    <>
    <QuoteRail actions={actions} />
    <ComposerPrimitive.Root id="composer-form" className="pi-composer composer" onSubmit={submitDraft} data-busy={busy ? "true" : undefined} data-expanded={expanded ? "true" : undefined} data-esc-stop-armed={escStop.armed ? "true" : undefined}>
              <ComposerActivity actions={actions} />
              <ExtensionCompletionMenu model={model} />
              {commandMenuOpen ? <CommandMenu candidates={candidateOptions} activeIndex={candidateIndex} onSelect={selectCandidate} onHover={setCandidateIndex} onHelp={setHelpCommand} /> : null}
              <ReferenceMenu model={model} />
              {escStop.armed ? <Group className="pi-composer-hint pi-esc-stop-hint" gap={6} wrap="nowrap" role="status" aria-live="polite" data-esc-stop-armed="true">
                <Text size="xs">{t("composer.input.escapePrefix")}<Kbd size="xs">Esc</Kbd>{t("composer.input.escapeSuffix")}</Text>
              </Group> : null}
              {plainSuggested ? <Group className="pi-composer-hint" gap="xs" wrap="nowrap">
                <Text size="xs" c="dimmed">{commandElsewhere || (unknownControl ? t("composer.input.unknown", { command: normalizedComposerText.split(/\s/)[0] ?? "" }) : t("composer.input.native"))}</Text>
                <Button id="send-as-plain" type="button" variant={plainMode ? "filled" : "subtle"} size="compact-xs" onClick={() => setPlainMode((value) => !value)} aria-pressed={plainMode}>{t("composer.input.plain")}</Button>
              </Group> : null}
              <AttachmentChips onReplace={attach.open} attachments={attachments.filter((attachment) => !attachment.path)} onRemove={(id) => actions.setAttachments((current) => current.filter((attachment) => attachment.id !== id))} />
              {attach.error ? <InlineAlert className="pi-upload-error">{attach.error}</InlineAlert> : null}
              <Group align="flex-start" gap={4} wrap="nowrap">
              <Box pos="relative" flex={1} miw={0} data-session-drop={sessionDrop.active || undefined}>
              <TaskEditor key={selectedSessionId} model={model}
                id="composer"
                data-status={status}
                data-sending={submitting ? true : undefined}
                data-queue={queueMode}
                onFocus={sleeping ? () => void actions.wakeSession() : undefined}
                onCompositionStart={() => { composingRef.current = true; compositionEndAtRef.current = 0; setComposition(true); }}
                onCompositionEnd={() => { composingRef.current = false; compositionEndAtRef.current = performance.now(); setComposition(false); }}
                onPasteCapture={(event) => {
                  const files = event.clipboardData.files;
                  if (!files.length) return;
                  event.preventDefault(); event.stopPropagation();
                  void uploadFiles(files);
                }}
                onDropCapture={(event) => { event.stopPropagation(); sessionDrop.onDrop(event); }}
                onDragOver={sessionDrop.onDragOver}
                onDragLeave={sessionDrop.onDragLeave}
                data-placeholder={expanded ? t("composer.placeholder.expanded") : resumable ? t("composer.placeholder.resume") : sleeping ? t("composer.placeholder.sleeping") : compacting ? t("composer.placeholder.compact") : autoCompacting ? (queueMode === "steer" ? t("composer.placeholder.compactingSteer") : t("composer.placeholder.compactingFollowUp")) : busy ? (queueMode === "steer" ? t("composer.placeholder.runningSteer") : t("composer.placeholder.runningFollowUp")) : t("composer.placeholder.default")}
                spellCheck={false}
                onKeyDownCapture={(event) => {
                  if (!(event.target instanceof Element) || !event.currentTarget.contains(event.target) || event.target.closest("button")) return;
                  onKeyDown(event);
                  // Lexical handles the remaining keys on the editable root, including soft breaks and undo.
                  if (event.defaultPrevented || (event.key === "Enter" && isImeGuarded({ composing: composingRef.current, compositionEndAt: compositionEndAtRef.current, isComposing: event.nativeEvent.isComposing, keyCode: event.keyCode }))) event.stopPropagation();
                }}
                aria-label={t("composer.input.label")}
                aria-controls={referenceMenuOpen ? "native-reference-list" : "native-candidate-list"}
                aria-activedescendant={referenceMenuOpen && references[referenceIndex] ? `native-reference-option-${referenceIndex}` : undefined}
                aria-expanded={commandMenuOpen || referenceMenuOpen}
              />
              {sessionDrop.active && <Text role="status" className="pi-session-drop-hint" size="sm" fw={600}>{t("composer.input.drop")}</Text>}
              </Box>
              <ComposerExpandButton expanded={expanded} onExpandedChange={setExpanded} />
              </Group>
              <Group ref={footer.ref} className="pi-composer-footer composer-footer" gap={6} wrap="nowrap">
                <VisuallyHidden id="input-count">{composerText.length} / {MAX_TEXT}</VisuallyHidden>
                <input {...attach.inputProps} />
                {/* Menu.Target overwrites its child's id with the menu id, so the stable id lives on Menu. */}
                <Menu id="composer-add" position="top-start" offset={8} withinPortal shadow="md" {...(phone ? COMPOSER_SHEET : { width: 220 })}>
                  <Menu.Target>
                    <ActionIcon className="pi-composer-add" type="button" variant="subtle" radius="xl" size={34} disabled={!selectedSessionId} aria-label={t("composer.menu.add")}><IconPlus size={phone ? 22 : 18} stroke={1.8} /></ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item id="upload-attachment" leftSection={<IconPaperclip size={16} stroke={1.7} />} onClick={() => attach.open()}>{t("composer.menu.attachment")}</Menu.Item>
                    <Menu.Item leftSection={<IconSlash size={16} stroke={1.7} />} onClick={() => { setComposerValue("/"); window.setTimeout(() => document.getElementById("composer")?.focus(), 0); }}>{t("composer.menu.command")}</Menu.Item>
                    <Menu.Item id="reference-session" leftSection={<IconMessages size={16} stroke={1.7} />} disabled={submitting} onClick={() => {
                      const next = `${composerText}${composerText && !/\s$/.test(composerText) ? " " : ""}@@`;
                      model.nextCursor.current = next.length;
                      setComposerValue(next);
                    }}>{t("composer.menu.session")}</Menu.Item>
                    <Menu.Item id="find-current-page" leftSection={<IconSearch size={16} stroke={1.7} />} onClick={findCurrentPage}>{t("composer.menu.find")}</Menu.Item>
                    <Menu.Item id="open-shortcuts" leftSection={<IconKeyboard size={16} stroke={1.7} />} onClick={() => setShortcutsOpen(true)}>{t("composer.menu.shortcuts")}</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
                <ComposerSettings actions={actions} tier={tier} />
                <Group gap={6} wrap="nowrap">
                  {busy || stopTarget?.cell ? <Tooltip label={t("composer.input.stopTitle")} openDelay={400}><ActionIcon id="cancel-operation" className="pi-composer-stop" type="button" variant="filled" radius="xl" size={34} onClick={onStopClick} disabled={!canStop} aria-label={t("composer.input.stopLabel")}><IconPlayerStopFilled size={14} /></ActionIcon></Tooltip> : null}
                  {busy && !compacting
                    ? <Button id="send-message" className={`pi-composer-send is-queue${hasDraft ? "" : " is-idle-hidden"}`} type="submit" radius="xl" size="compact-md" loading={submitting} rightSection={<IconArrowUp size={15} stroke={2} />} disabled={sendDisabled} aria-label={t("composer.input.queueLabel")} title={waitingTitle ?? t("composer.input.queueTitle", { primary: QUEUE_LABELS[queueMode], secondary: QUEUE_LABELS[otherQueue] })} data-queue={queueMode}>{t(QUEUE_SHORT[queueMode])}</Button>
                    : <ActionIcon id="send-message" className="pi-composer-send" type="submit" variant="filled" radius="xl" size={34} loading={submitting} disabled={sendDisabled} aria-label={t("composer.input.sendLabel")} title={waitingTitle ?? t("composer.input.sendTitle")}><IconArrowUp size={phone ? 22 : 18} stroke={2} /></ActionIcon>}
                </Group>
              </Group>
            </ComposerPrimitive.Root>
    </>
  );
}
