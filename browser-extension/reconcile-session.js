export function reconcileSession(stored, debuggerTargets, liveTabs) {
  const targetsById = new Map(debuggerTargets.map((target) => [target.id, target]));
  const tabsById = new Map(liveTabs.map((tab) => [tab.id, tab]));
  const attachedTabs = {};
  const sessionToRoute = {};
  const detachedTabs = [];

  for (const tab of Object.values(stored.attachedTabs ?? {})) {
    const liveTab = tabsById.get(tab.tabId);
    const target = targetsById.get(tab.targetId);
    if (liveTab && target?.attached && target.tabId === tab.tabId) {
      attachedTabs[tab.tabId] = { ...tab, url: liveTab.url ?? tab.url, title: liveTab.title ?? tab.title };
      sessionToRoute[tab.sessionId] = { tabId: tab.tabId, targetId: tab.targetId };
    } else {
      detachedTabs.push({
        type: 'tabDetached', targetId: tab.targetId, sessionId: tab.sessionId,
        reason: liveTab ? 'debugger_detached' : 'tab_closed',
      });
    }
  }

  const childRoutes = new Map(Object.entries(stored.sessionToRoute ?? {}).filter(([, route]) =>
    route.parentSessionId && attachedTabs[route.tabId] && targetsById.get(route.targetId)?.attached));
  // A descendant can survive only via its own still-attached parent, regardless of record order.
  let promoted;
  do {
    promoted = false;
    for (const [id, route] of childRoutes) {
      if (!Object.hasOwn(sessionToRoute, route.parentSessionId) ||
          sessionToRoute[route.parentSessionId].tabId !== route.tabId) continue;
      sessionToRoute[id] = { ...route };
      childRoutes.delete(id);
      promoted = true;
    }
  } while (promoted);

  return { attachedTabs, sessionToRoute, detachedTabs };
}
