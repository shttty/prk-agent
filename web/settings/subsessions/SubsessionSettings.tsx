import { useTranslation } from "react-i18next";
import type { PageActions, WorkbenchState } from "../../shell/page/page-types.ts";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { DerivationSettings } from "../../../src/gateway/wire/web-types.ts";
import type { DelegationPolicyEditorState, DerivationDraft, ModelOption, RoleConfig, RoleEditorState } from "./subsession-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { useWorkbench } from "../../workbench/subscription/use-workbench.js";
import { Loader } from "@mantine/core";
import InlineAlert from "../../design-system/inline-alert/InlineAlert.tsx";
import { buildDerivationPayload } from "./build-derivation-payload.ts";
import { DerivationDefaultsSection } from "./DerivationDefaultsSection.tsx";
import { DerivationPoliciesSection } from "./DerivationPoliciesSection.tsx";
import { DerivationPolicyEditor } from "./DerivationPolicyEditor.tsx";
import { DerivationRoleEditor } from "./DerivationRoleEditor.tsx";
import { DerivationRolesSection } from "./DerivationRolesSection.tsx";
import "./subsessions.css";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { useRelink } from "../list-page/use-relink.ts";
import { LinkWait } from "../list-page/LinkWait.tsx";

type SaveSection = "defaults" | "roles" | "policies";
let lastDerivation: { settings: DerivationSettings; models: readonly ModelOption[]; catalog: CapabilityCatalog | null } | null = null;

export default function SubsessionSettings({ actions }: { actions: PageActions; mobile?: boolean }) {
  const { t } = useTranslation();
  const initialModels = useWorkbench((state: WorkbenchState) => state.modelCatalog?.value?.models);
  const [form, setForm] = useState(() => lastDerivation ? derivationForm(lastDerivation.settings) : null);
  const [models, setModels] = useState<readonly ModelOption[]>(() => initialModels ?? lastDerivation?.models ?? []);
  const [catalog, setCatalog] = useState<CapabilityCatalog | null>(() => lastDerivation?.catalog ?? null);
  const [editor, setEditor] = useState<RoleEditorState | null>(null);
  const [policyEditor, setPolicyEditor] = useState<DelegationPolicyEditorState | null>(null);
  const [loading, setLoading] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useRelink(() => setAttempt((value) => value + 1), waiting);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [policiesChanged, setPoliciesChanged] = useState(false);
  const [error, setError] = useState<{ section: SaveSection; message: string } | null>(null);
  const generation = useRef(0);
  const invalidate = useCallback(() => { generation.current++; }, []);
  const applyResponse = useCallback((settings: DerivationSettings) => {
    setForm(derivationForm(settings));
    setPoliciesChanged(false);
  }, []);

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setError(null);
    Promise.all([
      actions.api.get<DerivationSettings>("/derivation"),
      actions.api.get<{ models?: ModelOption[] }>("/models").catch(() => null),
      actions.api.get<{ catalog?: CapabilityCatalog }>("/capabilities").catch(() => null),
    ]).then(([settings, modelsRes, capabilitiesRes]) => {
      if (current !== generation.current) return;
      lastDerivation = {
        settings,
        models: Array.isArray(modelsRes?.models) ? modelsRes.models : lastDerivation?.models ?? [],
        catalog: capabilitiesRes?.catalog ?? lastDerivation?.catalog ?? null,
      };
      applyResponse(settings);
      setWaiting(false);
      if (Array.isArray(modelsRes?.models)) setModels(modelsRes.models);
      if (capabilitiesRes?.catalog) setCatalog(capabilitiesRes.catalog);
    }).catch((cause: unknown) => {
      if (current !== generation.current) return;
      if (isConnectionFailure(cause)) setWaiting(true);
      else setError({ section: "defaults", message: toFailure(cause).message || t("subsessions.settings.loadFailed") });
    }).finally(() => {
      if (current === generation.current) setLoading(false);
    });
    return invalidate;
  }, [actions, applyResponse, invalidate, attempt, t]);

  if (waiting) return <LinkWait />;
  if (loading && !form) {
    return <div className="capability-loading" data-status="loading"><Loader size="sm" color="gray" /></div>;
  }

  if (!form) return <InlineAlert data-status="error">{error?.message}</InlineAlert>;
  const { defaults, draft, roles } = form;
  const busy = loading || saving;
  const persist = async (nextDraft: DerivationDraft, nextRoles: Record<string, RoleConfig>, section: SaveSection, onSuccess?: () => void) => {
    const current = generation.current;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const payload = buildDerivationPayload(nextDraft, nextRoles, defaults.delegationPolicies);
      const response = await actions.api.post<DerivationSettings>("/derivation", { derivation: payload, delegation: nextDraft.delegation });
      if (current !== generation.current) return;
      lastDerivation = { settings: response, models, catalog };
      applyResponse(response);
      onSuccess?.();
    } catch (cause) {
      if (current === generation.current && pageErrorMessage(cause)) setError({ section, message: toFailure(cause).message || t("subsessions.settings.saveFailed") });
    } finally {
      if (current === generation.current) setSaving(false);
    }
  };

  const change = (patch: Partial<DerivationDraft>) => {
    setSaved(false);
    setError(null);
    setForm({ ...form, draft: { ...draft, ...patch } });
    if (patch.delegationPolicies) setPoliciesChanged(true);
  };
  const errorAt = (section: SaveSection) => error?.section === section ? error.message : "";
  const { delegationPolicies } = draft;

  if (policyEditor) return <div className="subsession-settings">
    <DerivationPolicyEditor editor={policyEditor} builtin={policyEditor.id !== undefined && Object.hasOwn(defaults.delegationPolicies, policyEditor.id)} policies={delegationPolicies} roles={Object.keys(roles).sort()}
      onCancel={() => setPolicyEditor(null)} onApply={(id, policy) => {
        change({ delegationPolicies: { ...delegationPolicies, [id]: policy } });
        setPolicyEditor(null);
      }} />
  </div>;

  if (editor) {
    return <div className="subsession-settings" aria-busy={busy}>
      <DerivationRoleEditor
        editor={editor}
        existingNames={Object.keys(roles)} models={models}
        policies={delegationPolicies} catalog={catalog} busy={busy} saving={saving}
        error={errorAt("roles")}
        onCancel={() => { setError(null); setEditor(null); }}
        onSave={(name, rolePayload, originalName) => {
          const nextRoles: Record<string, RoleConfig> = {};
          let replaced = false;
          for (const [key, value] of Object.entries(roles)) {
            if (originalName && key === originalName) {
              nextRoles[name] = rolePayload;
              replaced = true;
            } else {
              nextRoles[key] = value;
            }
          }
          if (!replaced) nextRoles[name] = rolePayload;
          void persist(draft, nextRoles, "roles", () => setEditor(null));
        }}
      />
    </div>;
  }

  return <div className="subsession-settings" aria-busy={busy}>
    <DerivationDefaultsSection
      draft={draft}
      defaults={defaults} catalog={catalog} busy={busy} saving={saving} saved={saved}
      error={errorAt("defaults")}
      onChange={change}
      onSave={() => void persist(draft, roles, "defaults", () => setSaved(true))}
    />
    <DerivationPoliciesSection policies={delegationPolicies} builtinPolicies={defaults.delegationPolicies} busy={busy} error={errorAt("policies")}
      changed={policiesChanged} onSave={() => void persist(draft, roles, "policies", () => setSaved(true))}
      onAdd={() => { setError(null); setPolicyEditor({}); }}
      onEdit={(id) => { const policy = delegationPolicies[id]; if (policy) { setError(null); setPolicyEditor({ id, policy }); } }}
      onReset={(id) => {
        const policy = defaults.delegationPolicies[id];
        if (policy) change({ delegationPolicies: { ...delegationPolicies, [id]: policy } });
      }}
      onDelete={(id) => {
        const usedBy = Object.entries(roles).filter(([, role]) => role.delegation === id).map(([name]) => name);
        if (draft.delegation === id) usedBy.unshift(t("subsessions.settings.defaults"));
        if (usedBy.length) {
          setError({ section: "policies", message: t("subsessions.settings.inUse", { id, users: usedBy.join(t("subsessions.settings.separator")) }) });
          return;
        }
        const next = { ...delegationPolicies };
        delete next[id];
        change({ delegationPolicies: next });
      }}
    />
    <DerivationRolesSection
      roles={roles}
      builtinRoles={defaults.roles} busy={busy}
      error={errorAt("roles")}
      onAdd={() => { setSaved(false); setError(null); setEditor({ mode: "create", name: "", originalName: "", role: {} }); }}
      onEdit={(name) => { setSaved(false); setError(null); setEditor({ mode: "edit", name, originalName: name, role: roles[name] || {}, builtin: Object.hasOwn(defaults.roles, name) }); }}
      onDelete={(name) => {
        // Dropping a built-in role from the table brings back its built-in definition.
        const nextRoles = { ...roles };
        delete nextRoles[name];
        void persist(draft, nextRoles, "roles");
      }}
    />
  </div>;
}

function derivationForm({ derivation, delegation, defaults }: DerivationSettings) {
  const draft: DerivationDraft = {
    delegation,
    delegationPolicies: derivation.delegationPolicies,
    defaultToolMode: derivation.defaultToolMode ?? "",
    defaultIsolated: derivation.defaultIsolated ?? defaults.defaultIsolated,
    maxDepth: derivation.maxDepth ?? defaults.maxDepth,
    defaultInstructions: derivation.defaultInstructions ?? defaults.defaultInstructions,
    defaultCapabilities: derivation.defaultCapabilities ?? {},
  };
  return { defaults, draft, roles: { ...derivation.roles } };
}
