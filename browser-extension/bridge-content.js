(() => {
  if (window.top !== window || globalThis.__prkBrowserBridgeContent) return;
  globalThis.__prkBrowserBridgeContent = true;

  const retryStart = 500;
  let bound = false;
  let sawBindingChange = false;
  let port = null;
  let portRetry = null;
  let deviceName = null;
  let socket = null;
  let socketId = 0;
  let socketRetry = null;
  let socketDelay = retryStart;

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local" || !changes.boundOrigin) return;
    sawBindingChange = true;
    applyBinding(changes.boundOrigin.newValue);
  });
  chrome.storage.local.get("boundOrigin").then(({ boundOrigin }) => {
    if (!sawBindingChange) applyBinding(boundOrigin);
  }).catch((error) => console.warn("PRK browser bridge: cannot read binding", error));

  function applyBinding(origin) {
    bound = origin === location.origin;
    if (bound) {
      connectPort();
      return;
    }
    clearTimeout(portRetry);
    portRetry = null;
    disconnectPort();
  }

  function connectPort() {
    if (!bound || port || portRetry !== null || !chrome.runtime?.id) return;
    let current;
    try {
      current = chrome.runtime.connect({ name: "prk-browser-bridge" });
    } catch (error) {
      console.warn("PRK browser bridge: cannot connect to extension worker", error);
      retryPort();
      return;
    }
    port = current;
    current.onMessage.addListener((message) => {
      if (port !== current) return;
      switch (message.type) {
        case "lead":
          deviceName = message.name;
          connectSocket();
          break;
        case "standDown":
          stopSocket();
          break;
        case "deviceName":
          if (deviceName !== null) deviceName = message.name;
          break;
        case "send":
          if (message.socketId === socketId && socket?.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify(message.frame));
          }
          break;
      }
    });
    current.onDisconnect.addListener(() => {
      const error = chrome.runtime.lastError;
      if (port !== current) return;
      if (error) console.warn("PRK browser bridge: extension port disconnected", error.message);
      disconnectPort();
      retryPort();
    });
  }

  function retryPort() {
    if (!bound || portRetry !== null || !chrome.runtime?.id) return;
    portRetry = setTimeout(() => {
      portRetry = null;
      connectPort();
    }, retryStart);
  }

  function disconnectPort() {
    const previous = port;
    port = null;
    stopSocket();
    previous?.disconnect();
  }

  function post(message) {
    try {
      port.postMessage(message);
    } catch (error) {
      console.warn("PRK browser bridge: extension port unavailable", error);
      disconnectPort();
      retryPort();
    }
  }

  function connectSocket() {
    if (!port || deviceName === null || socket || socketRetry !== null) return;
    const url = new URL("/api/browser-bridge/ws", location.origin);
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    url.searchParams.set("name", deviceName);

    const id = ++socketId;
    let current;
    try {
      current = new WebSocket(url);
    } catch (error) {
      console.warn("PRK browser bridge: cannot open same-origin WebSocket", error);
      post({ type: "closed", socketId: id });
      retrySocket();
      return;
    }
    socket = current;
    current.onopen = () => {
      if (socket !== current) return;
      post({ type: "opened", socketId: id });
    };
    current.onmessage = ({ data }) => {
      if (socket !== current || current.readyState !== WebSocket.OPEN) return;
      let frame;
      try {
        frame = JSON.parse(data);
      } catch {
        current.close();
        return;
      }
      if (typeof frame?.type !== "string") {
        current.close();
        return;
      }
      if (frame.type === "welcome") socketDelay = retryStart;
      post({ type: "frame", socketId: id, frame });
    };
    current.onclose = () => {
      if (socket !== current) return;
      socket = null;
      post({ type: "closed", socketId: id });
      retrySocket();
    };
  }

  function retrySocket() {
    if (!port || deviceName === null) return;
    socketRetry = setTimeout(() => {
      socketRetry = null;
      connectSocket();
    }, socketDelay);
    socketDelay = Math.min(socketDelay * 2, 15_000);
  }

  function stopSocket() {
    deviceName = null;
    clearTimeout(socketRetry);
    socketRetry = null;
    socketDelay = retryStart;
    // Late events from this socket must not report state on a replacement port.
    const previous = socket;
    socket = null;
    previous?.close();
  }
})();
