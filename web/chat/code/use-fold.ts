import { useState } from "react";
/** A cache fill hydrates both sides of a tool. Only the requesting block unfolds. */
export function useFold(count: number, limit: number, loadContent?: () => Promise<unknown>) {
  const [expanded, setExpanded] = useState(false);
  const hidden = expanded ? 0 : Math.max(0, count - limit);
  const load = async () => {
    setExpanded(true);
    try { await loadContent?.(); }
    catch (error) { setExpanded(false); throw error; }
  };
  return { expanded, hidden, load, expand: () => setExpanded(true) };
}
