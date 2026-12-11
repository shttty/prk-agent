/** Bring the pending ask (or other user prompt) into view and put focus on its first control. */
export function revealUserPrompt() {
  const restore = document.querySelector<HTMLElement>('[data-action="ask-expand"]');
  if (restore) {
    restore.scrollIntoView({ block: "nearest" });
    restore.click();
    return;
  }
  const prompt = document.querySelector<HTMLElement>('[data-prompt-kind="ask"]') || document.querySelector<HTMLElement>("[data-prompt-kind]");
  if (!prompt) return;
  prompt.scrollIntoView({ block: "nearest" });
  const control = prompt.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])");
  (control || prompt).focus({ preventScroll: true });
}
