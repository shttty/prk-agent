import type { ReactNode } from "react";
import type { DerivationSettings, MainSpaceSettings as MainSpaceSettingsPayload } from "../../../src/gateway/wire/web-types.ts";
import type { PageActions, WorkbenchState } from "../../shell/page/page-types.ts";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { ModelOption } from "../subsessions/subsession-types.ts";
import type { MainSpaceDraft } from "./main-space-types.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Group, Loader, NativeSelect, Textarea, TextInput } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { PrkSwitch } from "../../design-system/switch/PrkSwitch.tsx";
import { DELEGATION_LABEL, delegationOptions } from "../../sessions/delegation/delegation-constants.ts";
import { DelegationHint } from "../../sessions/delegation/DelegationHint.tsx";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { LinkWait } from "../list-page/LinkWait.tsx";
import { useRelink } from "../list-page/use-relink.ts";
import { CapabilityOverrides } from "../subsessions/CapabilityOverrides.tsx";
import { buildMainSpacePayload } from "./build-main-space-payload.ts";
import "../subsessions/subsessions.css";

const ALL_THINKING = ["off", "minimal", "low", "medium", "high", "xhigh", "max"];
let lastMain: { settings: MainSpaceSettingsPayload; models: readonly ModelOption[]; catalog: CapabilityCatalog | null } | null = null;

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return <div className="subsession-field">
    <div className="subsession-field-label"><span>{label}</span>{hint}</div>
    <div className="subsession-field-control">{children}</div>
  </div>;
}

export default function MainSpaceSettings({ actions }: { actions: PageActions }) {
  const storeModels = useWorkbench((state: WorkbenchState) => state.modelCatalog?.value?.models);
  const storePolicies = useWorkbench((state: WorkbenchState) => state.delegationPolicies);
  const [draft, setDraft] = useState<MainSpaceDraft | null>(() => lastMain ? draftFromSettings(lastMain.settings) : null);
  const [models, setModels] = useState<readonly ModelOption[]>(() => storeModels ?? lastMain?.models ?? []);
  const [catalog, setCatalog] = useState<CapabilityCatalog | null>(() => lastMain?.catalog ?? null);
  const [policies, setPolicies] = useState(() => storePolicies);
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
      else setError(toFailure(cause).message || "Main 空间设置读取失败。");
    }).finally(() => {
      if (current === generation.current) setLoading(false);
    });
    return invalidate;
  }, [actions, invalidate, attempt]);

  if (!draft) {
    if (waiting) return <div className="subsession-settings"><LinkWait /></div>;
    return <div className="subsession-settings">
      {error ? <InlineAlert id="main-space-error" data-status="error">{error}</InlineAlert> : <Loader size="sm" />}
    </div>;
  }

  const busy = loading || saving;
  const update = (patch: Partial<MainSpaceDraft>) => { setSaved(false); setError(""); setDraft((current) => (current ? { ...current, ...patch } : current)); };

  const modelOptions: { value: string; label: string }[] = [{ value: "", label: "跟随全局默认" }];
  if (draft.model && !models.some((item) => item.value === draft.model)) modelOptions.push({ value: draft.model, label: draft.model });
  for (const model of models) modelOptions.push({ value: model.value, label: model.provider ? `${model.label || model.value} · ${model.provider}` : (model.label || model.value) });
  const selectedModel = models.find((item) => item.value === draft.model);
  const supportedLevels = draft.model ? (selectedModel?.thinkingLevels || (draft.thinkingLevel ? [draft.thinkingLevel] : ALL_THINKING)) : ALL_THINKING;
  const thinkingOptions = [{ value: "", label: "跟随全局默认" }, ...supportedLevels.map((level) => ({ value: level, label: level }))];

  const handleModelChange = (nextModel: string) => {
    const nextEntry = models.find((item) => item.value === nextModel);
    const nextLevels = nextModel ? (nextEntry?.thinkingLevels || []) : ALL_THINKING;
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
        <h3 className="pi-settings-heading">Main 空间默认设置</h3>
        <Group gap={10} wrap="nowrap">
          {saved ? <span id="main-space-status" className="subsession-status" data-status="saved" role="status">已保存</span> : null}
          <Button id="save-main-space" size="xs" loading={saving} disabled={busy} onClick={() => void save()}>保存</Button>
        </Group>
      </div>
      {error ? <InlineAlert id="main-space-error" data-status="error">{error}</InlineAlert> : null}
      <div className="subsession-card">
        <Field label={`默认${DELEGATION_LABEL}`} hint={<DelegationHint id="main-delegation-hint" level={draft.delegation} policies={policies} />}>
          <NativeSelect id="main-default-delegation" className="subsession-select" size="xs" aria-label={`默认${DELEGATION_LABEL}`}
            value={draft.delegation} disabled={busy} data={delegationOptions(policies)}
            onChange={(event) => update({ delegation: event.currentTarget.value })} />
        </Field>
        <Field label="默认模型" hint={<span className="subsession-field-hint">新建 Main 会话时生效，留空继承全局默认</span>}>
          <NativeSelect id="main-default-model" className="subsession-select" size="xs" aria-label="默认模型"
            value={draft.model} disabled={busy} data={modelOptions}
            onChange={(event) => handleModelChange(event.currentTarget.value)} />
        </Field>
        <Field label="默认思考等级">
          <NativeSelect id="main-default-thinking" className="subsession-select" size="xs" aria-label="默认思考等级"
            value={draft.thinkingLevel} disabled={busy} data={thinkingOptions}
            onChange={(event) => update({ thinkingLevel: event.currentTarget.value })} />
        </Field>
        <div className="subsession-field is-column">
          <span className="subsession-field-label">默认工作目录</span>
          <TextInput id="main-default-cwd" size="xs" aria-label="默认工作目录" placeholder="留空则跟随本地实例默认目录（绝对路径）"
            value={draft.defaultCwd} disabled={busy} onChange={(event) => update({ defaultCwd: event.currentTarget.value })} />
        </div>
        <CapabilityOverrides id="main-default-capabilities" scope="Main 空间" fallback="未覆写，跟随工具与 Skills 设置"
          catalog={catalog} capabilities={draft.capabilities} disabled={busy} onChange={(capabilities) => update({ capabilities })} />
        <Field label="交接默认订阅" hint={<span className="subsession-field-hint">session_open 未显式指定时默认 subscribe=true</span>}>
          <PrkSwitch id="main-default-subscribe" aria-label="交接默认订阅" checked={draft.defaultSubscribe} disabled={busy}
            onChange={(event) => update({ defaultSubscribe: event.currentTarget.checked })} />
        </Field>
        <div className="subsession-field is-column">
          <span className="subsession-field-label">补充调度指令</span>
          <Textarea id="main-instructions" aria-label="补充调度指令" placeholder="可选，追加到 <main> 系统提示词末尾"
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
