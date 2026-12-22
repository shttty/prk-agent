import { useMemo } from "react";
import { useWorkbench } from "../../../../workbench/subscription/use-workbench.ts";
import { nativeWidget } from "../native-widget.ts";
import { TODO_WIDGET_KEY } from "./todo-constants.ts";

/** The selected session's todo list, or null when it has none with items the Web can draw. */
export function useTodoData() {
  const node = useWorkbench((state) => (state.session.extensionUiRender ?? state.session.cachedDisplay?.extensionUiRender)?.widgets
    ?.find((widget) => widget.key === TODO_WIDGET_KEY)?.node);
  return useMemo(() => {
    const data = nativeWidget(TODO_WIDGET_KEY, node);
    return data?.total ? data : null;
  }, [node]);
}
