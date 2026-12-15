import { t } from "../i18n/assemble-i18n.ts";
import { loadPageLanguage } from "../i18n/load-page-language.ts";

await loadPageLanguage();

const form = document.querySelector("form");
const input = document.querySelector("input");
const toggle = document.getElementById("toggle-token");
const errorBox = document.getElementById("login-error");
const submit = document.getElementById("login-submit");
const heading = document.querySelector("h1");
const hint = document.querySelector(".hint");
const label = document.querySelector("label");
if (!form || !input || !toggle || !errorBox || !(submit instanceof HTMLButtonElement) || !heading || !hint || !label) {
  throw new Error("Incomplete login form");
}

document.title = t("login.page.title");
heading.textContent = t("login.page.heading");
hint.textContent = t("login.page.hint");
label.textContent = t("login.form.token");
submit.textContent = t("login.form.submit");

const showError = (message: string) => {
  errorBox.textContent = message;
  errorBox.hidden = !message;
};
if (new URLSearchParams(location.search).has("token")) showError(t("login.error.invalid"));

const setVisible = (show: boolean) => {
  input.type = show ? "text" : "password";
  toggle.textContent = show ? t("login.toggle.hide") : t("login.toggle.show");
  toggle.setAttribute("aria-label", show ? t("login.toggle.hideLabel") : t("login.toggle.showLabel"));
};
setVisible(false);
toggle.addEventListener("click", () => setVisible(input.type === "password"));

const login = async (token: string) => {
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
    showError(response.status === 401 ? t("login.error.invalid") : t("login.error.failed", { status: response.status }));
    input.select();
    input.focus();
  } catch {
    showError(t("login.error.network"));
  } finally {
    submit.disabled = false;
  }
};

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const token = input.value.trim();
  if (token) void login(token);
  else {
    showError(t("login.error.missing"));
    input.focus();
  }
});
