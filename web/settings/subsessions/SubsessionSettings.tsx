import type { PageActions, WorkbenchState } from "../../shell/page/page-types.ts";
import type { CapabilityCatalog } from "../capabilities/capability-types.ts";
import type { DerivationSettings } from "../../../src/gateway/wire/web-types.ts";
import type { DelegationPolicyEditorState, DerivationDefaults, DerivationDraft, ModelOption, RoleConfig, RoleEditorState } from "./subsession-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useCallback } from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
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

export default function SubsessionSettings({ actions }: { actions: PageActions; mobile?: boolean }) {
  const initialModels = useWorkbench((state: WorkbenchState) => state.modelCatalog?.value?.models);
  const [defaults, setDefaults] = useState<DerivationDefaults | null>(null);
  const [draft, setDraft] = useState<DerivationDraft | null>(null);
  const [roles, setRoles] = useState<Record<string, RoleConfig>>({});
  // Only the initial list: the page loads its own catalog below.
  const [models, setModels] = useState<readonly ModelOption[]>(() => initialModels || []);
  const [catalog, setCatalog] = useState<CapabilityCatalog | null>(null);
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
  const applyResponse = useCallback(({ derivation, delegation, defaults }: DerivationSettings) => {
    setDefaults(defaults);
    setPoliciesChanged(false);
    setDraft({
      delegation,
      delegationPolicies: derivation.delegationPolicies,
      defaultToolMode: derivation.defaultToolMode ?? "",
      defaultIsolated: derivation.defaultIsolated ?? defaults.defaultIsolated,
      maxDepth: derivation.maxDepth ?? defaults.maxDepth,
      defaultInstructions: derivation.defaultInstructions ?? defaults.defaultInstructions,
      defaultCapabilities: derivation.defaultCapabilities ?? {},
    });
    setRoles({ ...derivation.roles });
  }, []);

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setError(null);
    Promise.all([
      actions.api.get<DerivationSettings>("/derivation"),
      actions.api.get<{ models?: ModelOption[] }>("/models").catch(() => null),
      actions.api.get<{ catalog?: CapabilityCatalog }>("/capabilities").catch(() => null),
    ]).then(([derivationRes, modelsRes, capabilitiesRes]) => {
      if (current !== generation.current) return;
      applyResponse(derivationRes);
      setWaiting(false);
      if (Array.isArray(modelsRes?.models)) setModels(modelsRes.models);
      if (capabilitiesRes?.catalog) setCatalog(capabilitiesRes.catalog);
    }).catch((cause: unknown) => {
      if (current !== generation.current) return;
      if (isConnectionFailure(cause)) setWaiting(true);
      else setError({ section: "defaults", message: toFailure(cause).message || "子会话设置读取失败。" });
    }).finally(() => {
      if (current === generation.current) setLoading(false);
    });
    return invalidate;
  }, [actions, applyResponse, invalidate, attempt]);

  if (waiting) return <LinkWait />;
  if (loading) {
    return <div className="capability-loading" data-status="loading"><Loader size="sm" color="gray" /></div>;
  }

  if (!draft || !defaults) return <InlineAlert data-status="error">{error?.message}</InlineAlert>;
  const persist = async (nextDraft: DerivationDraft, nextRoles: Record<string, RoleConfig>, section: SaveSection, onSuccess?: () => void) => {
    const current = generation.current;
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const payload = buildDerivationPayload(nextDraft, nextRoles, defaults.delegationPolicies);
      const response = await actions.api.post<DerivationSettings>("/derivation", { derivation: payload, delegation: nextDraft.delegation });
      if (current !== generation.current) return;
      applyResponse(response);
      onSuccess?.();
    } catch (cause) {
      if (current === generation.current && pageErrorMessage(cause)) setError({ section, message: toFailure(cause).message || "子会话设置保存失败。" });
    } finally {
      if (current === generation.current) setSaving(false);
    }
  };

  const change = (patch: Partial<DerivationDraft>) => {
    setSaved(false);
    setError(null);
    setDraft({ ...draft, ...patch });
    if (patch.delegationPolicies) setPoliciesChanged(true);
  };
  const errorAt = (section: SaveSection) => error?.section === section ? error.message : "";
  const { delegationPolicies } = draft;

  if (policyEditor) return <div className="subsession-settings">
    <DerivationPolicyEditor editor={policyEditor} policies={delegationPolicies} roles={Object.keys(roles).sort()}
      onCancel={() => setPolicyEditor(null)} onApply={(id, policy) => {
        change({ delegationPolicies: { ...delegationPolicies, [id]: policy } });
        setPolicyEditor(null);
      }} />
  </div>;

  if (editor) {
    return <div className="subsession-settings" aria-busy={saving}>
      <DerivationRoleEditor
        editor={editor}
        existingNames={Object.keys(roles)}
        models={models}
        policies={delegationPolicies}
        catalog={catalog}
        busy={saving}
        saving={saving}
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

  return <div className="subsession-settings" aria-busy={saving}>
    <DerivationDefaultsSection
      draft={draft}
      defaults={defaults}
      catalog={catalog}
      busy={saving}
      saving={saving}
      saved={saved}
      error={errorAt("defaults")}
      onChange={change}
      onSave={() => void persist(draft, roles, "defaults", () => setSaved(true))}
    />
    <DerivationPoliciesSection policies={delegationPolicies} builtinPolicies={defaults.delegationPolicies} busy={saving} error={errorAt("policies")}
      changed={policiesChanged} onSave={() => void persist(draft, roles, "policies", () => setSaved(true))}
      onAdd={() => { setError(null); setPolicyEditor({}); }}
      onEdit={(id) => { const policy = delegationPolicies[id]; if (policy) { setError(null); setPolicyEditor({ id, policy }); } }}
      onReset={(id) => {
        const policy = defaults.delegationPolicies[id];
        if (policy) change({ delegationPolicies: { ...delegationPolicies, [id]: policy } });
      }}
      onDelete={(id) => {
        const usedBy = Object.entries(roles).filter(([, role]) => role.delegation === id).map(([name]) => name);
        if (draft.delegation === id) usedBy.unshift("全局默认");
        if (usedBy.length) {
          setError({ section: "policies", message: `${id} 正被 ${usedBy.join("、")} 使用。请先切换这些委派档位。` });
          return;
        }
        const next = { ...delegationPolicies };
        delete next[id];
        change({ delegationPolicies: next });
      }}
    />
    <DerivationRolesSection
      roles={roles}
      builtinRoles={defaults.roles}
      busy={saving}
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
