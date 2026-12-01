import { useWorkbench } from "../../../workbench/subscription/use-workbench.ts";
/** Model, thinking and tool-mode choices for the selected session, shared by the inline selects and the "+" menu. */
export function useComposerSettings() {
  const selectedSessionId = useWorkbench((state) => state.selectedSessionId);
  const submitting = useWorkbench((state) => state.session.pending.has("sending"));
  const nativePending = useWorkbench((state) => state.session.pending.has("nativeActionPending"));
  const connected = useWorkbench((state) => state.session.connection === "connected");
  const modelCatalog = useWorkbench((state) => state.modelCatalog);
  const snapshotModel = useWorkbench((state) => state.session.snapshot?.model);
  const thinkingLevel = useWorkbench((state) => state.session.snapshot?.thinkingLevel);
  const toolMode = useWorkbench((state) => state.session.snapshot?.toolMode);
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
    modelDisabled: settingsDisabled || !enabled("model") || !models.length,
    thinkingDisabled: settingsDisabled || !enabled("thinking") || !thinkingLevels.length,
    toolModeDisabled: !selectedSessionId || !connected || nativePending || !toolModeAction || toolModeAction.enabled === false,
    thinkingPlaceholder: selectedModel && !thinkingLevels.length ? "不支持思考" : "思考程度未知",
  };
}
