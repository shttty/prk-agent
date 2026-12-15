import { useTranslation } from "react-i18next";
import { Menu } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import type { ChatActions } from "../../thread/chat-actions-types.ts";
import type { SessionHostSnapshot } from "../../../../src/gateway/wire/web-types.ts";
import { useComposerSettings } from "./use-composer-settings.ts";
export const TOOL_MODES = ["code", "direct"];
export type SettingKind = "thinking" | "toolMode" | "speed";
export const SPEED_LABELS = {
  standard: "composer.speed.standard", fast: "composer.speed.fast", ultrafast: "composer.speed.ultrafast",
} as const satisfies Record<NonNullable<SessionHostSnapshot["speed"]>, string>;
const check = (on: boolean) => <span className="pi-setting-check">{on ? <IconCheck size={14} stroke={2} /> : null}</span>;
export function SettingChoices({ kind, actions }: { kind: SettingKind; actions: ChatActions }) {
  const { t } = useTranslation();
  const { modelValue, selectedModel, speed, speedDisabled, thinkingLevel, thinkingLevels, thinkingDisabled, thinkingPlaceholder, toolMode, toolModeDisabled } = useComposerSettings();
  if (kind === "speed") {
    if (!selectedModel?.supportsSpeed) return null;
    const choose = (level: string) => { void actions.executeNativeAction("speed", { model: modelValue, level }, { transcript: false }); };
    return (
      <div id="chat-speed-menu" data-setting-value={speed}>
        {Object.entries(SPEED_LABELS).map(([level, label]) => (
          <Menu.Item key={level} role="menuitemradio" aria-checked={level === speed} data-speed-option={level} disabled={speedDisabled} leftSection={check(level === speed)} onClick={() => choose(level)}>{t(label)}</Menu.Item>
        ))}
        <Menu.Divider />
        <Menu.Label>{t("composer.speed.notice")}</Menu.Label>
      </div>
    );
  }
  if (kind === "thinking") {
    const choose = (level: string) => { if (level !== thinkingLevel) void actions.executeNativeAction("thinking", { level }, { transcript: false }); };
    return (
      <div id="chat-thinking-menu" data-setting-value={thinkingLevel || ""}>
        {thinkingLevels.length ? thinkingLevels.map((level) => (
          <Menu.Item key={level} role="menuitemradio" aria-checked={level === thinkingLevel} data-thinking-option={level} disabled={thinkingDisabled} leftSection={check(level === thinkingLevel)} onClick={() => choose(level)}>{level}</Menu.Item>
        )) : <Menu.Item disabled>{thinkingPlaceholder}</Menu.Item>}
      </div>
    );
  }
  const choose = (mode: string) => { if (mode !== toolMode) void actions.executeNativeAction("tool-mode", { mode }, { transcript: false }); };
  return (
    <div id="chat-tool-mode-menu" data-setting-value={toolMode || ""}>
      {TOOL_MODES.map((mode) => (
        <Menu.Item key={mode} role="menuitemradio" aria-checked={mode === toolMode} data-tool-mode={mode} disabled={toolModeDisabled} leftSection={check(mode === toolMode)} onClick={() => choose(mode)}>{mode}</Menu.Item>
      ))}
    </div>
  );
}
