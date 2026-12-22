import { useTranslation } from "react-i18next";
import type { ReactNode } from "react";
import type { DerivationSettings, MainSpaceSettings as MainSpaceSettingsPayload } from "../../../src/gateway/wire/web-types.ts";
import type { PageActions, WorkbenchState } from "../../shell/page/page-types.ts";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { ModelOption } from "../subsessions/subsession-types.ts";
import type { MainSpaceDraft } from "./main-space-types.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Group, Loader, Textarea, TextInput } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { policiesForScope } from "../../sessions/delegation/delegation-constants.ts";
import { DelegationHint } from "../../sessions/delegation/DelegationHint.tsx";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { LinkWait } from "../list-page/LinkWait.tsx";
import { useRelink } from "../list-page/use-relink.ts";
import { CapabilityOverrides } from "../subsessions/CapabilityOverrides.tsx";
import { delegationSelectOptions } from "../select/delegation-select-options.ts";
import { modelSelectOptions } from "../select/model-select-options.ts";
import { ALL_THINKING } from "../select/thinking-constants.ts";
import { SettingsSelect } from "../select/SettingsSelect.tsx";
import { buildMainSpacePayload } from "./build-main-space-payload.ts";
import "../subsessions/subsessions.css";

let lastMain: { settings: MainSpaceSettingsPayload; models: readonly ModelOption[]; catalog: CapabilityCatalog | null } | null = null;

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <div className="subsession-field">
    <div className="subsession-field-label"><span>{label}</span>{hint}</div>
    <div className="subsession-field-control">{children}</div>
  </div>;
}

export default function MainSpaceSettings({ actions }: { actions: PageActions }) {
  const { t } = useTranslation();
  const storeModels = useWorkbench((state: WorkbenchState) => state.modelCatalog?.value?.models);
  const storePolicies = useWorkbench((state: WorkbenchState) => state.delegationPolicies);
  const [draft, setDraft] = useState<MainSpaceDraft | null>(() => lastMain ? draftFromSettings(lastMain.settings) : null);
  const [models, setModels] = useState<readonly ModelOption[]>(() => storeModels ?? lastMain?.models ?? []);
  const [catalog, setCatalog] = useState<CapabilityCatalog | null>(() => lastMain?.catalog ?? null);
  const [allPolicies, setPolicies] = useState(() => storePolicies);
  const policies = policiesForScope(allPolicies, "main");
  const [loading, setLoading] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useRelink(() => setAttempt((value) => value + 1), waiting);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const invalidate = useCallback(() => { generation.current++; }, []);

  useEffect(() => {
    if (Object.keys(storePolicies).length > 0) setPolicies(storePolicies);
  }, [storePolicies]);

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setError("");
    Promise.all([
      actions.api.get<MainSpaceSettingsPayload>("/settings/main"),
      actions.api.get<{ models?: ModelOption[] }>("/models").catch(() => null),
      actions.api.get<{ catalog?: CapabilityCatalog }>("/capabilities").catch(() => null),
      actions.api.get<DerivationSettings>("/derivation").catch(() => null),
    ]).then(([settings, modelsRes, capabilitiesRes, derivationRes]) => {
      if (current !== generation.current) return;
      const nextModels = Array.isArray(modelsRes?.models) ? modelsRes.models : lastMain?.models ?? [];
      const nextCatalog = capabilitiesRes?.catalog ?? lastMain?.catalog ?? null;
      lastMain = { settings, models: nextModels, catalog: nextCatalog };
      setDraft(draftFromSettings(settings));
      setWaiting(false);
      if (Array.isArray(modelsRes?.models)) setModels(modelsRes.models);
      if (capabilitiesRes?.catalog) setCatalog(capabilitiesRes.catalog);
      if (derivationRes?.derivation.delegationPolicies) setPolicies(derivationRes.derivation.delegationPolicies);
    }).catch((cause: unknown) => {
      if (current !== generation.current) return;
      if (isConnectionFailure(cause)) setWaiting(true);
      else setError(toFailure(cause).message || t("mainSpace.defaults.loadFailed"));
    }).finally(() => {
      if (current === generation.current) setLoading(false);
    });
    return invalidate;
  }, [actions, invalidate, attempt, t]);

  if (!draft) {
    if (waiting) return <div className="subsession-settings"><LinkWait /></div>;
    return <div className="subsession-settings">
      {error ? <InlineAlert id="main-space-error" data-status="error">{error}</InlineAlert> : <Loader size="sm" />}
    </div>;
  }

  const busy = loading || saving;
  const update = (patch: Partial<MainSpaceDraft>) => { setSaved(false); setError(""); setDraft((current) => (current ? { ...current, ...patch } : current)); };

  const modelOptions = modelSelectOptions(models, draft.model, t("mainSpace.defaults.followModel"));
  const selectedModel = models.find((item) => item.value === draft.model);
  const supportedLevels = draft.model ? (selectedModel?.thinkingLevels || (draft.thinkingLevel ? [draft.thinkingLevel] : ALL_THINKING)) : ALL_THINKING;
  const thinkingOptions = [{ value: "", label: t("mainSpace.defaults.followThinking") }, ...supportedLevels.map((level) => ({ value: level, label: level }))];

  const handleModelChange = (nextModel: string) => {
    const nextEntry = models.find((item) => item.value === nextModel);
    const nextLevels: readonly string[] = nextModel ? (nextEntry?.thinkingLevels || []) : ALL_THINKING;
    const keepThinking = !draft.thinkingLevel || nextLevels.includes(draft.thinkingLevel);
    update({ model: nextModel, ...(keepThinking ? {} : { thinkingLevel: "" }) });
  };

  const save = async () => {
    const current = ++generation.current;
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const result = await actions.api.post<MainSpaceSettingsPayload>("/settings/main", buildMainSpacePayload(draft));
      if (current !== generation.current) return;
      lastMain = { settings: result, models, catalog };
      setDraft(draftFromSettings(result));
      setSaved(true);
    } catch (cause) {
      if (current === generation.current) setError(pageErrorMessage(cause));
    } finally {
      if (current === generation.current) setSaving(false);
    }
  };

  return <div className="subsession-settings" aria-busy={busy}>
    <section className="settings-section subsession-section" data-section="main-space">
      <div className="subsession-section-head">
        <h3 className="pi-settings-heading">{t("mainSpace.defaults.heading")}</h3>
        <Group gap={10} wrap="nowrap">
          {saved ? <span id="main-space-status" className="subsession-status" data-status="saved" role="status">{t("mainSpace.defaults.saved")}</span> : null}
          <Button id="save-main-space" size="xs" loading={saving} disabled={busy} onClick={() => void save()}>{t("mainSpace.defaults.save")}</Button>
        </Group>
      </div>
      {error ? <InlineAlert id="main-space-error" data-status="error">{error}</InlineAlert> : null}
      <div className="subsession-card">
        <Field label={t("mainSpace.defaults.delegation")} hint={<DelegationHint id="main-delegation-hint" level={draft.delegation} policies={policies} />}>
          <SettingsSelect id="main-default-delegation" className="subsession-select" size="xs" aria-label={t("mainSpace.defaults.delegationLabel")}
            value={draft.delegation} disabled={busy} options={delegationSelectOptions({ policies, current: draft.delegation })}
            onChange={(delegation) => update({ delegation })} />
        </Field>
        <Field label={t("mainSpace.defaults.model")} hint={<span className="subsession-field-hint">{t("mainSpace.defaults.modelHint")}</span>}>
          <SettingsSelect id="main-default-model" className="subsession-select" size="xs" aria-label={t("mainSpace.defaults.modelLabel")} searchable nothingFoundMessage={t("mainSpace.defaults.noMatches")}
            value={draft.model} disabled={busy} options={modelOptions}
            onChange={handleModelChange} />
        </Field>
        <Field label={t("mainSpace.defaults.thinking")}>
          <SettingsSelect id="main-default-thinking" className="subsession-select" size="xs" aria-label={t("mainSpace.defaults.thinkingLabel")}
            value={draft.thinkingLevel} disabled={busy || (Boolean(draft.model) && supportedLevels.length === 0)} options={thinkingOptions}
            onChange={(thinkingLevel) => update({ thinkingLevel })} />
        </Field>
        <div className="subsession-field is-column">
          <span className="subsession-field-label">{t("mainSpace.defaults.cwd")}</span>
          <TextInput id="main-default-cwd" size="xs" aria-label={t("mainSpace.defaults.cwdLabel")} placeholder={t("mainSpace.defaults.cwdPlaceholder")}
            value={draft.defaultCwd} disabled={busy} onChange={(event) => update({ defaultCwd: event.currentTarget.value })} />
        </div>
        <CapabilityOverrides id="main-default-capabilities" scope={t("mainSpace.defaults.scope")} fallback={t("mainSpace.defaults.fallback")}
          catalog={catalog} capabilities={draft.capabilities} disabled={busy} onChange={(capabilities) => update({ capabilities })} />
        <Field label={t("mainSpace.defaults.subscribe")} hint={<span className="subsession-field-hint">{t("mainSpace.defaults.subscribeHint")}</span>}>
          <PrkSwitch id="main-default-subscribe" aria-label={t("mainSpace.defaults.subscribeLabel")} checked={draft.defaultSubscribe} disabled={busy}
            onChange={(event) => update({ defaultSubscribe: event.currentTarget.checked })} />
        </Field>
        <div className="subsession-field is-column">
          <span className="subsession-field-label">{t("mainSpace.defaults.instructions")}</span>
          <Textarea id="main-instructions" size="xs" aria-label={t("mainSpace.defaults.instructionsLabel")} placeholder={t("mainSpace.defaults.instructionsPlaceholder")}
            autosize minRows={2} maxRows={6} value={draft.instructions} disabled={busy}
            onChange={(event) => update({ instructions: event.currentTarget.value })} />
        </div>
      </div>
    </section>
  </div>;
}

function draftFromSettings({ main }: MainSpaceSettingsPayload): MainSpaceDraft {
  return {
    delegation: main.delegation,
    model: main.model ?? "",
    thinkingLevel: main.thinkingLevel ?? "",
    defaultCwd: main.defaultCwd ?? "",
    capabilities: { ...(main.capabilities ?? {}) },
    defaultSubscribe: main.defaultSubscribe,
    instructions: main.instructions ?? "",
  };
}
