export function renderLoginPage(options: { readonly invalidToken?: boolean } = {}): string {
  const initialError = options.invalidToken ? "令牌无效，请检查后重试。" : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>PRK · 登录</title>
  <style>
    :root {
      --bg: #ECEFF4;
      --card: #FFFFFF;
      --ink: #2E3440;
      --muted: #4C566A;
      --line: #DDE3EC;
      --line-strong: #CBD2DD;
      --input-bg: #F8F9FB;
      --accent: #41618A;
      --accent-hover: #36506F;
      --accent-ink: #FFFFFF;
      --ring: rgba(94, 129, 172, 0.35);
      --danger: #93323D;
      --danger-bg: rgba(147, 50, 61, 0.08);
      --danger-line: rgba(147, 50, 61, 0.28);
      --shadow: 0 2px 6px rgba(46, 52, 64, 0.05), 0 14px 32px -14px rgba(46, 52, 64, 0.16);
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: #2E3440;
        --card: #353C4A;
        --ink: #ECEFF4;
        --muted: #B6BECC;
        --line: #434C5E;
        --line-strong: #4C566A;
        --input-bg: #272C36;
        --accent: #88C0D0;
        --accent-hover: #A5D2DE;
        --accent-ink: #20242C;
        --ring: rgba(136, 192, 208, 0.42);
        --danger: #EFAEB3;
        --danger-bg: rgba(239, 174, 179, 0.12);
        --danger-line: rgba(239, 174, 179, 0.32);
        --shadow: 0 2px 8px rgba(0, 0, 0, 0.24), 0 16px 36px -14px rgba(0, 0, 0, 0.45);
      }
    }
    * { box-sizing: border-box; }
    html, body { height: 100%; margin: 0; }
    body {
      display: grid;
      place-items: center;
      padding: 20px;
      background: var(--bg);
      color: var(--ink);
      font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Noto Sans SC", sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    main {
      width: min(376px, 100%);
      padding: 28px 26px 24px;
      border-radius: 14px;
      background: var(--card);
      border: 1px solid var(--line);
      box-shadow: var(--shadow);
    }
    .brand {
      font: italic 600 28px/1 Georgia, "Times New Roman", serif;
      letter-spacing: -0.02em;
      margin: 0 0 12px;
      color: var(--ink);
    }
    h1 { font-size: 17px; font-weight: 600; margin: 0 0 4px; }
    .hint { margin: 0 0 20px; font-size: 13px; color: var(--muted); }
    label { display: block; font-size: 12px; font-weight: 500; color: var(--muted); margin-bottom: 6px; }
    .field { position: relative; display: flex; align-items: center; }
    input[type="password"], input[type="text"] {
      width: 100%;
      height: 40px;
      padding: 0 54px 0 12px;
      border-radius: 9px;
      border: 1px solid var(--line-strong);
      background: var(--input-bg);
      color: var(--ink);
      font: 14px/1.2 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      outline: none;
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }
    input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--ring); }
    .toggle {
      position: absolute;
      right: 6px;
      height: 28px;
      padding: 0 8px;
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--muted);
      font: 12px/1 inherit;
      cursor: pointer;
    }
    .toggle:hover { color: var(--ink); }
    .error {
      margin: 12px 0 0;
      padding: 9px 11px;
      border-radius: 8px;
      border: 1px solid var(--danger-line);
      background: var(--danger-bg);
      color: var(--danger);
      font-size: 13px;
    }
    .error[hidden] { display: none; }
    .submit {
      width: 100%;
      height: 40px;
      margin-top: 16px;
      border: 0;
      border-radius: 9px;
      background: var(--accent);
      color: var(--accent-ink);
      font: 600 14px/1 inherit;
      cursor: pointer;
      transition: background 140ms ease, opacity 140ms ease;
    }
    .submit:hover:not(:disabled) { background: var(--accent-hover); }
    .submit:disabled { opacity: 0.6; cursor: wait; }
  </style>
</head>
<body>
  <main>
    <div class="brand" aria-hidden="true">Pi.</div>
    <h1>访问验证</h1>
    <p class="hint">输入访问令牌以进入工作台。</p>
    <form id="login-form" method="post" action="/api/auth/login" novalidate>
      <label for="token-input">访问令牌</label>
      <div class="field">
        <input id="token-input" name="token" type="password" autocomplete="current-password" spellcheck="false" autofocus required>
        <button id="toggle-token" class="toggle" type="button" aria-label="显示令牌">显示</button>
      </div>
      <div id="login-error" class="error" role="alert"${initialError ? "" : " hidden"}>${initialError}</div>
      <button id="login-submit" class="submit" type="submit">登录</button>
    </form>
  </main>
  <script>
    (() => {
      const form = document.getElementById("login-form");
      const input = document.getElementById("token-input");
      const toggle = document.getElementById("toggle-token");
      const errorBox = document.getElementById("login-error");
      const submit = document.getElementById("login-submit");
      const showError = (msg) => { errorBox.textContent = msg; errorBox.hidden = !msg; };
      toggle.addEventListener("click", () => {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        toggle.textContent = show ? "隐藏" : "显示";
        toggle.setAttribute("aria-label", show ? "隐藏令牌" : "显示令牌");
      });
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const token = input.value.trim();
        if (!token) { showError("请输入访问令牌。"); input.focus(); return; }
        submit.disabled = true;
        showError("");
        try {
          const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({ token }),
          });
          if (response.ok) {
            const url = new URL(location.href);
            url.searchParams.delete("token");
            location.replace(url.pathname + url.search + url.hash);
            return;
          }
          showError(response.status === 401 ? "令牌无效，请检查后重试。" : "登录失败（" + response.status + "）。");
          input.select();
          input.focus();
        } catch {
          showError("无法连接服务，请稍后重试。");
        } finally {
          submit.disabled = false;
        }
      });
    })();
  </script>
</body>
</html>`;
}
