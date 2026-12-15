import { t } from "../../../i18n/assemble-i18n.ts";

import type { ConfigSection } from "../capability-types.ts";

// PRK's own terminal timings, rendered with the same form (values from /api/capabilities `terminal`).
export const terminalSections = (): ConfigSection[] => [{ title: t("capabilities.terminal.title"), fields: [
  { key: "yieldMs", label: t("capabilities.terminal.yield"), type: "number", scale: 1000, unit: t("capabilities.terminal.yieldUnit"), min: 0 },
  { key: "foregroundQuietMs", label: t("capabilities.terminal.quiet"), type: "number", scale: 1000, unit: t("capabilities.terminal.quietUnit"), min: 0 },
  { key: "timeoutMs", label: t("capabilities.terminal.timeout"), type: "number", scale: 1000, unit: t("capabilities.terminal.timeoutUnit"), min: 0, description: t("capabilities.terminal.unlimited") },
  { key: "quietNotifyDefault", label: t("capabilities.terminal.notify"), type: "boolean" },
  { key: "quietLadderMs", label: t("capabilities.terminal.ladder"), type: "list", itemType: "number", scale: 1000, unit: t("capabilities.terminal.ladderUnit") },
  { key: "outputBytes", label: t("capabilities.terminal.output"), type: "number", unit: t("capabilities.terminal.outputUnit"), min: 4 },
  { key: "scrollbackLines", label: t("capabilities.terminal.scrollback"), type: "number", min: 1 },
  { key: "historyCommands", label: t("capabilities.terminal.history"), type: "number", min: 1 },
] }];
