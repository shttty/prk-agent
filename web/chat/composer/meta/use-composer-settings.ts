import { t } from "../../../i18n/assemble-i18n.ts";
import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
import { transcriptSnapshot } from "../../../workbench/subscription/transcript-snapshot.ts";
/** Model, thinking and tool-mode choices for the selected session, shared by the inline selects and the "+" menu. */
export function useComposerSettings() {
  const selectedSessionId = useWorkbench((state) => state.selectedSessionId);
  const submitting = useWorkbench((state) => state.session.pending.has("sending"));
  const nativePending = useWorkbench((state) => state.session.pending.has("nativeActionPending"));
  const connected = useWorkbench((state) => state.session.connection === "connected" && state.session.snapshot !== null);
  const modelCatalog = useWorkbench((state) => state.modelCatalog);
  const snapshotModel = useWorkbench((state) => transcriptSnapshot(state)?.model);
  const thinkingLevel = useWorkbench((state) => transcriptSnapshot(state)?.thinkingLevel);
  const speed = useWorkbench((state) => transcriptSnapshot(state)?.speed ?? "standard");
  const toolMode = useWorkbench((state) => transcriptSnapshot(state)?.toolMode);
  const catalog = useWorkbench((state) => state.session.nativeCatalog?.value);
  const models = modelCatalog.value?.models ?? [];
  const modelValue = typeof snapshotModel === "string" ? snapshotModel : "";
  const selectedModel = models.find((model) => model.value === modelValue);
  const thinkingLevels = selectedModel?.thinkingLevels ?? [];
  const settingsDisabled = submitting || !selectedSessionId || !connected || nativePending;
  const enabled = (name: string) => catalog?.actions?.find((action) => action.name === name)?.enabled !== false;
  const toolModeAction = catalog?.actions?.find((action) => action.name === "tool-mode");
  return {
    modelCatalog, models, modelValue, selectedModel, thinkingLevel, thinkingLevels, toolMode,
    speed, speedDisabled: settingsDisabled || !selectedModel?.supportsSpeed || catalog?.target.readOnly === true,
    modelDisabled: settingsDisabled || !enabled("model") || !models.length,
    thinkingDisabled: settingsDisabled || !enabled("thinking") || !thinkingLevels.length,
    toolModeDisabled: !selectedSessionId || !connected || nativePending || !toolModeAction || toolModeAction.enabled === false,
    thinkingPlaceholder: selectedModel && !thinkingLevels.length ? t("composer.settings.unsupported") : t("composer.settings.unknown"),
  };
}
