import { t } from "../../i18n/assemble-i18n.ts";
import type { ProviderAuthType, ProviderLoginSnapshot } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useCallback, useEffect, useRef, useState } from "react";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { activeLoginId } from "./active-login-id.ts";
import { LOGIN_ACTIVE, LOGIN_POLL_MS, PROVIDER_AUTH_PATH } from "./provider-auth-constants.ts";

/** A login to start (`type`) or one already running to follow (`loginId`). */
export type LoginRequest = { providerId: string; providerName: string } & ({ type: ProviderAuthType } | { loginId: string });

/**
 * One interactive login: starts it (or follows the running one a 409 names), reads it back every LOGIN_POLL_MS until it
 * ends, answers its prompts and cancels it. `onFinished` runs once per flow when the Gateway reports an end state.
 */
export function useProviderLogin(api: PageApi, request: LoginRequest, onFinished: (status: ProviderLoginSnapshot["status"]) => void) {
  const [snapshot, setSnapshot] = useState<ProviderLoginSnapshot | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [flow, setFlow] = useState<LoginRequest>(request);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  const status = snapshot?.status;
  useEffect(() => {
    if (status && !LOGIN_ACTIVE.has(status)) finished.current(status);
  }, [snapshot?.loginId, status]);
  const base = `${PROVIDER_AUTH_PATH}/login`;
  // A poll that left before an answer was posted may return after it; the newer snapshot stays.
  const take = useCallback((next: ProviderLoginSnapshot) => setSnapshot((prev) => (prev?.loginId === next.loginId && prev.updatedAt > next.updatedAt ? prev : next)), []);
  useEffect(() => {
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const adopt = (next: ProviderLoginSnapshot) => {
      if (!live) return;
      take(next);
      if (LOGIN_ACTIVE.has(next.status)) timer = setTimeout(() => void follow(next.loginId), LOGIN_POLL_MS);
    };
    const fail = (cause: unknown) => { if (live) setError(pageErrorMessage(cause) || t("providerAuth.login.disconnected")); };
    const follow = (loginId: string) => api.get<ProviderLoginSnapshot>(`${base}/${encodeURIComponent(loginId)}`).then(adopt, fail);
    setSnapshot(null); setError("");
    if ("loginId" in flow) void follow(flow.loginId);
    else {
      api.post<ProviderLoginSnapshot>(base, { providerId: flow.providerId, type: flow.type }).then(adopt, (cause: unknown) => {
        const running = activeLoginId(cause);
        if (running) void follow(running); else fail(cause);
      });
    }
    return () => { live = false; clearTimeout(timer); };
  }, [api, base, flow, take]);
  const act = useCallback(async (path: string, body: object) => {
    if (!snapshot) return;
    setBusy(true); setError("");
    try { take(await api.post<ProviderLoginSnapshot>(`${base}/${encodeURIComponent(snapshot.loginId)}/${path}`, body)); }
    catch (cause) { setError(pageErrorMessage(cause)); }
    finally { setBusy(false); }
  }, [api, base, snapshot, take]);
  const respond = (promptId: string, value: string) => act("respond", { promptId, value });
  const cancel = () => act("cancel", {});
  const retry = (type: ProviderAuthType) => setFlow({ providerId: request.providerId, providerName: request.providerName, type });
  return { snapshot, error, busy, respond, cancel, retry };
}
