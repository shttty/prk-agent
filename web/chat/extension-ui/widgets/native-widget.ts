import type { HostedNode } from "../../../../src/gateway/wire/web-types.ts";
import { stripAnsi } from "../../ansi/strip-ansi.ts";
import { parseTodoWidget } from "./todo/parse-todo-widget.ts";
import { TODO_WIDGET_KEY } from "./todo/todo-constants.ts";

/**
 * prk-todolist's widget as data (its text format is the plugin's docs/widget-format.md), or null when the widget shows
 * the plugin's own content. The monitor draws the parsed list; the composer tray leaves it out.
 */
export function nativeWidget(widgetKey: string, node: HostedNode | undefined) {
  if (widgetKey !== TODO_WIDGET_KEY || node?.kind !== "text" || !Array.isArray(node.lines)) return null;
  return parseTodoWidget(node.lines.map(stripAnsi));
}
