import { useTranslation } from "react-i18next";
import "./meta.css";
import { Select } from "@mantine/core";
import { useElementSize } from "@mantine/hooks";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { transcriptSnapshot } from "../../../workbench/subscription/transcript-snapshot.ts";
import { ContextUsage } from "./ContextUsage.tsx";
import { IconChevronDown } from "@tabler/icons-react";
import { memo } from "react";
import type { SettingKind } from "./SettingChoices.tsx";
import { ModelMenu } from "./ModelMenu.tsx";
import { TOOL_MODES } from "./SettingChoices.tsx";
import { useComposerSettings } from "./use-composer-settings.ts";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { ComposerTier } from "./composer-tier.ts";
import type { KeyboardEvent } from "react";
const chevron = <IconChevronDown size={12} stroke={1.8} />;
// Which settings leave the row for the model menu, per tier.
const FOLDED: Partial<Record<ComposerTier, SettingKind[]>> = { phone: ["thinking", "toolMode"], folded: ["toolMode"] };
export const ComposerSettings = memo(function ComposerSettings({ actions, phone }: { actions: ChatActions; phone: boolean }) {
  const { t } = useTranslation();
  const settings = useComposerSettings();
  const { thinkingLevel, thinkingLevels, toolMode } = settings;
  const usage = useWorkbench((state) => transcriptSnapshot(state)?.contextUsage);
  const sessionKey = useWorkbench((state) => `${state.selectedSessionId}:${state.session.streamId || ""}:${state.session.snapshot?.sessionId || ""}`);
  // Measure the space left by the actual send and stop controls, including localized queue labels.
  const { ref, width } = useElementSize();
  const tier: ComposerTier = phone ? "phone" : width >= 560 ? "full" : width >= 400 ? "short" : width >= 330 ? "tight" : "folded";
  const folded = FOLDED[width < 230 ? "phone" : tier] || [];
  const ringOnly = tier === "folded" || width < 160;
  // The selects sit inside the composer form: Enter on a closed select must not submit the draft.
  const keepDraft = (event: KeyboardEvent) => { if (event.key === "Enter") event.preventDefault(); };
  return (
      <div ref={ref} className="pi-composer-settings" id="composer-settings" data-tier={tier} role="group" aria-label={t("composer.settings.label")}>
        <ModelMenu actions={actions} tier={tier} folded={folded} />
        {folded.includes("thinking") ? null : <Select
          id="chat-thinking-select"
          data-setting-value={thinkingLevel || ""}
          className="pi-setting-select"
          size="xs"
          variant="unstyled"
          aria-label={t("composer.settings.thinking")}
          placeholder={settings.thinkingPlaceholder}
          data={thinkingLevels.map((level) => ({ value: level, label: tier === "folded" ? level : t("composer.settings.thinkingLevel", { level }) }))}
          renderOption={({ option }) => <span data-thinking-option={option.value}>{option.value}</span>}
          value={thinkingLevel && thinkingLevels.includes(thinkingLevel) ? thinkingLevel : null}
          onChange={(value) => { if (value && value !== thinkingLevel) void actions.executeNativeAction("thinking", { level: value }, { transcript: false }); }}
          onKeyDown={keepDraft}
          disabled={settings.thinkingDisabled}
          allowDeselect={false}
          rightSection={chevron}
          comboboxProps={{ position: "top-start", withinPortal: true, width: 140 }}
        />}
        {folded.includes("toolMode") ? null : <Select
          id="chat-tool-mode"
          data-setting-value={toolMode || ""}
          className="pi-setting-select"
          size="xs"
          variant="unstyled"
          aria-label={t("composer.settings.toolLabel")}
          placeholder={t("composer.settings.toolUnknown")}
          data={TOOL_MODES.map((mode) => ({ value: mode, label: tier === "tight" ? mode : t("composer.settings.toolMode", { mode }) }))}
          renderOption={({ option }) => <span data-tool-mode={option.value}>{option.value}</span>}
          value={toolMode || null}
          onChange={(value) => { if (value && value !== toolMode) void actions.executeNativeAction("tool-mode", { mode: value }, { transcript: false }); }}
          onKeyDown={keepDraft}
          disabled={settings.toolModeDisabled}
          allowDeselect={false}
          rightSection={chevron}
          comboboxProps={{ position: "top-start", withinPortal: true, width: 140 }}
        />}
        <ContextUsage key={sessionKey} usage={usage} actions={actions} sessionKey={sessionKey} short={tier !== "full"} ringOnly={ringOnly} />
      </div>
  );
});
