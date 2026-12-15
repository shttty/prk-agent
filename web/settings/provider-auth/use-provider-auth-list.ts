import type { ProviderAuthList, ProviderLogoutResult } from "../../../src/gateway/wire/web-types.ts";
import type { PageApi } from "../../shell/page/page-types.ts";
import { useCallback, useEffect, useState } from "react";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { useRelink } from "../list-page/use-relink.ts";
import { PROVIDER_AUTH_PATH } from "./provider-auth-constants.ts";
let lastProviders: ProviderAuthList | null = null;

/**
 * The providers `/api/settings/provider-auth` lists, with their redacted credential state. `pending` names the provider
 * whose logout is in flight; `notice` reports a logout warning from the Gateway.
 */
export function useProviderAuthList(api: PageApi) {
  const [list, setProviders] = useState(() => lastProviders);
  const [loading, setLoading] = useState(true);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const load = useCallback(() => {
    setLoading(true);
    return api.get<ProviderAuthList>(PROVIDER_AUTH_PATH)
      .then((list) => { lastProviders = list; setProviders(list); setError(""); setWaiting(false); })
      .catch((cause: unknown) => { if (isConnectionFailure(cause)) setWaiting(true); else setError(pageErrorMessage(cause)); })
      .finally(() => setLoading(false));
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  useRelink(load, waiting);
  const logout = async (providerId: string) => {
    setPending(providerId); setError(""); setNotice("");
    let done = false;
    try {
      const result = await api.post<ProviderLogoutResult>(`${PROVIDER_AUTH_PATH}/logout`, { providerId });
      done = true;
      if (result.warning) setNotice(result.warning);
    } catch (cause) {
      setError(pageErrorMessage(cause));
    } finally {
      setPending(null);
    }
    await load();
    return done;
  };
  return { providers: list?.providers, sourceApis: list?.sourceApis ?? [], loading, waiting, error, notice, pending, load, logout };
}
