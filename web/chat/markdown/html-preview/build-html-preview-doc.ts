import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { HTML_PREVIEW_ESCAPE_EVENT, HTML_PREVIEW_HEIGHT_EVENT } from "./html-preview-constants.ts";

const FULL_DOCUMENT = /^\s*(?:<!doctype\s+html\b|<html\b)/i;
const BARE_SVG = /^\s*<svg\b[\s\S]*<\/svg>\s*$/i;
const HEAD_OPEN = /<head\b[^>]*>/i;
const HTML_OPEN = /<html\b[^>]*>/i;
const BODY_CLOSE = /<\/body\s*>/i;

const UI_FALLBACK = 'system-ui, -apple-system, "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const MONO_FALLBACK = 'ui-monospace, "SFMono-Regular", "Noto Sans Mono CJK SC", monospace';

/** Wraps an HTML/JS/SVG document or snippet with active PRK theme tokens and height reporting for a sandboxed iframe. */
export function buildHtmlPreviewDoc(
  source: string,
  theme: VisualThemeSnapshot,
  channelId: string,
  interactive: boolean,
): string {
  const headInject = buildHeadInjection(theme, interactive);
  const bodyInject = interactive ? buildEscapeScript(channelId) : buildResizeScript(channelId);
  if (FULL_DOCUMENT.test(source)) return injectIntoDocument(source, headInject, bodyInject);
  const bodyContent = BARE_SVG.test(source) ? `<div class="prk-svg-stage">${source}</div>` : source;
  return `<!doctype html><html><head>${headInject}</head><body>${bodyContent}${bodyInject}</body></html>`;
}

function buildHeadInjection(theme: VisualThemeSnapshot, interactive: boolean): string {
  const { tokens: t } = theme;
  const vars = [
    `color-scheme: ${theme.scheme};`,
    `--pi-bg: ${t.bg};`,
    `--pi-surface: ${t.surface};`,
    `--pi-surface-2: ${t.surface2};`,
    `--pi-code-bg: ${t.codeBg};`,
    `--pi-selected: ${t.selected};`,
    `--pi-hover: ${t.hover};`,
    `--pi-ink: ${t.ink};`,
    `--pi-ink-2: ${t.ink2};`,
    `--pi-muted: ${t.muted};`,
    `--pi-faint: ${t.faint};`,
    `--pi-line: ${t.line};`,
    `--pi-line-strong: ${t.lineStrong};`,
    `--pi-card-line: ${t.cardLine};`,
    `--pi-accent: ${t.accent};`,
    `--pi-accent-strong: ${t.accentStrong};`,
    `--pi-accent-soft: ${t.accentSoft};`,
    `--pi-ok: ${t.ok};`,
    `--pi-warn: ${t.warn};`,
    `--pi-danger: ${t.danger};`,
    `--pi-radius-sm: ${t.radiusSm};`,
    `--pi-radius: ${t.radius};`,
    `--pi-radius-pill: ${t.radiusPill};`,
    `--pi-font-ui: ${theme.fontUi}, ${UI_FALLBACK};`,
    `--pi-font-mono: ${theme.fontMono}, ${MONO_FALLBACK};`,
  ].join("");
  const css = [
    `:root{${vars}}`,
    ":where(*,*::before,*::after){box-sizing:border-box}",
    `:where(html,body){margin:0;padding:0;background:var(--pi-bg);color:var(--pi-ink);font-family:var(--pi-font-ui);line-height:1.5;-webkit-font-smoothing:antialiased${interactive ? ";min-height:100%" : ";overflow:hidden"}}`,
    `:where(body){display:flow-root${interactive ? ";padding:18px 20px" : ""}}`,
    ":where(a){color:var(--pi-accent-strong)}",
    `:where(.prk-svg-stage){display:flex;justify-content:center;align-items:center${interactive ? ";min-height:calc(100vh - 36px)" : ";padding:4px 0"}}`,
    ":where(.prk-svg-stage>svg){display:block;max-width:100%;height:auto}",
  ].join("");
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="${theme.scheme}"><style data-prk-preview>${css}</style>`;
}

function buildResizeScript(channelId: string): string {
  const safeId = JSON.stringify(channelId).replace(/</g, "\\u003c");
  const safeEvent = JSON.stringify(HTML_PREVIEW_HEIGHT_EVENT);
  return `<script data-prk-preview>(()=>{const id=${safeId};const type=${safeEvent};let last=0;const measure=()=>{const body=document.body;if(!body)return;const h=Math.ceil(Math.max(body.scrollHeight,body.getBoundingClientRect().height));if(h>0&&h!==last){last=h;window.parent.postMessage({type,id,height:h},"*");}};if(typeof ResizeObserver==="function"&&document.body)new ResizeObserver(measure).observe(document.body);if(typeof MutationObserver==="function"&&document.body)new MutationObserver(measure).observe(document.body,{childList:true,subtree:true,attributes:true});window.addEventListener("load",measure);window.addEventListener("resize",measure);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure,()=>{});requestAnimationFrame(measure);})();</script>`;
}

function buildEscapeScript(channelId: string): string {
  const safeId = JSON.stringify(channelId).replace(/</g, "\\u003c");
  const safeEvent = JSON.stringify(HTML_PREVIEW_ESCAPE_EVENT);
  return `<script data-prk-preview>(()=>{const id=${safeId};const type=${safeEvent};window.addEventListener("keydown",(e)=>{if(e.key==="Escape"&&!e.defaultPrevented&&!e.isComposing)window.parent.postMessage({type,id},"*");});})();</script>`;
}

function injectIntoDocument(source: string, headInject: string, bodyInject: string): string {
  let result = source;
  const headMatch = HEAD_OPEN.exec(result);
  if (headMatch) {
    const at = headMatch.index + headMatch[0].length;
    result = `${result.slice(0, at)}${headInject}${result.slice(at)}`;
  } else {
    const htmlMatch = HTML_OPEN.exec(result);
    if (htmlMatch) {
      const at = htmlMatch.index + htmlMatch[0].length;
      result = `${result.slice(0, at)}<head>${headInject}</head>${result.slice(at)}`;
    } else {
      result = `<head>${headInject}</head>${result}`;
    }
  }
  if (!bodyInject) return result;
  const bodyMatch = BODY_CLOSE.exec(result);
  if (bodyMatch) {
    return `${result.slice(0, bodyMatch.index)}${bodyInject}${result.slice(bodyMatch.index)}`;
  }
  return `${result}${bodyInject}`;
}
