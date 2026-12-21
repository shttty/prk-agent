import { layout } from "../../layout/layout-store.ts";
import { editorLayoutKey } from "../../../workspace/editor-layout/editor-layout-key.ts";
import { mergeSavedLayout } from "../../../workspace/editor-layout/merge-saved-layout.ts";
export function resetLayout(workspaceSessionId: string | null, workspaceMounted: boolean) {
    layout.reset();
    // The mounted phone pane already has one group. Merge legacy splits even before its first mount.
    if (workspaceSessionId && !workspaceMounted) {
      const key = editorLayoutKey(workspaceSessionId);
      const merged = mergeSavedLayout(window.localStorage.getItem(key) ?? "");
      if (merged) window.localStorage.setItem(key, JSON.stringify(merged));
    }
}
