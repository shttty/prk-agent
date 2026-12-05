(() => {
  const bind = document.getElementById("bind");
  const unbind = document.getElementById("unbind");
  const share = document.getElementById("share");
  const detach = document.getElementById("detach");
  const name = document.getElementById("device-name");
  const saveName = document.getElementById("save-name");
  const debug = document.getElementById("debug-console");
  const error = document.getElementById("error");
  const connection = { connected: "已连接", connecting: "连接中…", disconnected: "未连接" };

  let activeTab;
  let bindUrl;
  let snapshot;
  let busy = false;
  let nameEdited = false;
  let statusRequest = 0;
  let refreshPending = false;

  bind.addEventListener("click", () => {
    const url = bindUrl;
    if (!url) return;
    void act(async () => {
      // Permission prompts require the click's user gesture; no await before request().
      const port = url.port || (url.protocol === "https:" ? "443" : "80");
      const granted = await chrome.permissions.request({ origins: [`${url.protocol}//${url.hostname}:${port}/*`] });
      if (!granted) throw new Error("未授予站点权限");
      return request({ type: "bind", origin: url.origin });
    });
  });
  unbind.addEventListener("click", () => void act(() => request({ type: "unbind" })));
  share.addEventListener("click", () => void act(() => request({ type: "share", tabId: activeTab.id })));
  detach.addEventListener("click", () => void act(() => request({ type: "detach", tabId: activeTab.id })));
  name.addEventListener("input", () => {
    nameEdited = name.value !== snapshot.deviceName;
    saveName.disabled = !nameEdited;
  });
  document.getElementById("device-settings").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!nameEdited) return;
    void act(async () => {
      const status = await request({ type: "settings", deviceName: name.value });
      nameEdited = false;
      return status;
    });
  });
  debug.addEventListener("change", () => {
    const debugConsole = debug.checked;
    void act(() => request({ type: "settings", debugConsole }));
  });
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "statusChanged") void refresh();
  });

  void initTab();
  void refresh();

  async function initTab() {
    try {
      [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const url = activeTab?.url ? new URL(activeTab.url) : null;
      if (url?.protocol === "http:" || url?.protocol === "https:") bindUrl = url;
      document.getElementById("current-tab").textContent =
        [activeTab?.title, bindUrl?.origin].filter(Boolean).join(" · ") || "无可用标签页";
      renderActions();
    } catch (cause) {
      showError(cause.message);
    }
  }

  async function request(message) {
    const reply = await chrome.runtime.sendMessage(message);
    if (!reply) throw new Error("扩展后台没有响应");
    if ("error" in reply) throw new Error(reply.error);
    return reply;
  }

  async function refresh() {
    if (busy) {
      refreshPending = true;
      return;
    }
    const requestId = ++statusRequest;
    try {
      const status = await request({ type: "status" });
      if (requestId !== statusRequest) return;
      snapshot = status;
      render();
    } catch (cause) {
      if (requestId !== statusRequest) return;
      if (!snapshot) document.getElementById("connection-status").textContent = "状态不可用";
      showError(cause.message);
    }
  }

  async function act(operation) {
    if (busy) return;
    busy = true;
    statusRequest++;
    showError("");
    renderActions();
    try {
      snapshot = await operation();
    } catch (cause) {
      showError(cause.message);
      refreshPending = true;
    } finally {
      busy = false;
      render();
      if (refreshPending) {
        refreshPending = false;
        void refresh();
      }
    }
  }

  function render() {
    document.getElementById("bound-origin").textContent = snapshot.boundOrigin ?? "未绑定";
    document.getElementById("connection-status").textContent = connection[snapshot.connectionStatus];
    document.getElementById("cdp-url").textContent = snapshot.cdpUrl ?? "—";
    if (!nameEdited) name.value = snapshot.deviceName;
    debug.checked = snapshot.debugConsole;

    const list = document.getElementById("attached-tabs");
    list.replaceChildren(...snapshot.tabs.map((tab) => {
      const item = document.createElement("li");
      item.textContent = tab.title || tab.url || `标签页 ${tab.tabId}`;
      const detail = document.createElement("small");
      const source = tab.shared ? "手动共享" : "PRK 新建";
      detail.textContent = tab.title && tab.url ? `${source} · ${tab.url}` : source;
      item.append(detail);
      return item;
    }));
    const empty = document.getElementById("empty-tabs");
    empty.textContent = "暂无";
    empty.hidden = snapshot.tabs.length > 0;
    renderActions();
  }

  function renderActions() {
    const bound = snapshot?.boundOrigin;
    const attached = snapshot?.tabs.some((tab) => tab.tabId === activeTab?.id);
    bind.hidden = !snapshot || !bindUrl || Boolean(bound);
    unbind.hidden = !bound;
    share.hidden = !bound || activeTab?.id == null || attached;
    detach.hidden = !attached;
    for (const button of [bind, unbind, share, detach]) button.disabled = busy;
    name.disabled = debug.disabled = busy || !snapshot;
    saveName.disabled = name.disabled || !nameEdited;
  }

  function showError(message) {
    error.textContent = message;
    error.hidden = !message;
  }
})();
