import type { PageApi } from "../../shell/page/page-types.ts";
import { toFailure } from "../../shell/page/to-failure.ts";
import { useCallback, useEffect, useState } from "react";
import { isConnectionFailure } from "../../workbench/store/requests/is-connection-failure.js";
import { pageErrorMessage } from "../../workbench/store/requests/page-error-message.js";
import { useRelink } from "../list-page/use-relink.ts";

type SoulView = { configured: boolean; content: string; revision: string; path: string; maxBytes: number };
let lastSoul: SoulView | null = null;
const PATH = "/settings/soul";

/**
 * The soul file through `/api/settings/soul`: `view` is the last read or saved file, `draft` the editor text.
 * A save carries the revision it edited; `conflict` is set when the file changed outside the page meanwhile.
 */
export function useSoulFile(api: PageApi) {
  const [{ view, draft, conflict }, setFile] = useState(() => ({ view: lastSoul, draft: lastSoul?.content ?? "", conflict: false }));
  const setDraft = (draft: string) => setFile((file) => ({ ...file, draft }));
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [waiting, setWaiting] = useState(false);
  const adopt = useCallback((next: SoulView, discardDraft: boolean) => {
    lastSoul = next;
    setFile(({ view, draft, conflict }) => {
      if (!discardDraft && view && draft !== view.content) {
        // A refresh must not let a draft overwrite a newer revision it was not based on.
        return { view: next, draft, conflict: conflict || view.revision !== next.revision || view.path !== next.path };
      }
      return { view: next, draft: next.content, conflict: false };
    });
    setError(""); setWaiting(false);
  }, []);
  const load = useCallback((discardDraft = false) => {
    setBusy(true);
    return api.get<SoulView>(PATH).then((next) => adopt(next, discardDraft)).catch((cause: unknown) => { if (isConnectionFailure(cause)) setWaiting(true); else setError(toFailure(cause).message); }).finally(() => setBusy(false));
  }, [api, adopt]);
  useEffect(() => { void load(); }, [load]);
  useRelink(load, waiting);
  const save = async () => {
    setBusy(true); setError("");
    try { adopt(await api.post<SoulView>(PATH, { content: draft, revision: view?.revision }), true); }
    catch (cause) {
      if (toFailure(cause).code === "CONFLICT") setFile((file) => ({ ...file, conflict: true }));
      else setError(pageErrorMessage(cause));
    } finally { setBusy(false); }
  };
  const dirty = view !== null && draft !== view.content;
  return { view, waiting, draft, setDraft, dirty, busy, error, conflict, reload: () => load(true), save, revert: () => setDraft(view?.content ?? "") };
}
