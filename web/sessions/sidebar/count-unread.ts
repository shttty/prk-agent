import type { SidebarItem } from "./sidebar-types.ts";

export function countUnread(items: Iterable<SidebarItem>) {
  let count = 0;
  for (const item of items) if (item.state !== "unreadable" && item.done) count++;
  return count;
}
