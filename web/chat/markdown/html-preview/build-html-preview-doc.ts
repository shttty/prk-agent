import type { VisualThemeSnapshot } from "../visual/visual-theme-types.ts";
import { buildPreviewThemeVars } from "./build-preview-theme-vars.ts";
import {
  HTML_PREVIEW_ESCAPE_EVENT,
  HTML_PREVIEW_HEIGHT_EVENT,
  HTML_PREVIEW_READY_EVENT,
  HTML_PREVIEW_SYNC_EVENT,
} from "./html-preview-constants.ts";

const FULL_DOCUMENT = /^\s*(?:<!doctype\s+html\b|<html\b)/i;
const BARE_SVG = /^\s*<svg\b[\s\S]*<\/svg>\s*$/i;
const HEAD_OPEN = /<head\b[^>]*>/i;
const HTML_OPEN = /<html\b[^>]*>/i;
const BODY_CLOSE = /<\/body\s*>/i;

/** Builds a single-load sandboxed HTML/JS/SVG document with inline/modal CSS and `postMessage` mode/theme sync. */
export function buildHtmlPreviewDoc(
  source: string,
  initialTheme: VisualThemeSnapshot,
  channelId: string,
): string {
  const headInject = buildHeadInjection(initialTheme);
  const bodyInject = buildBridgeScript(channelId);
  if (FULL_DOCUMENT.test(source)) return injectIntoDocument(source, headInject, bodyInject);
  const bodyContent = BARE_SVG.test(source) ? `<div class="prk-svg-stage">${source}</div>` : source;
  return `<!doctype html><html data-prk-mode="inline"><head>${headInject}</head><body>${bodyContent}${bodyInject}</body></html>`;
}

function buildHeadInjection(theme: VisualThemeSnapshot): string {
  const vars = [
    `color-scheme:${theme.scheme};`,
    ...Object.entries(buildPreviewThemeVars(theme)).map(([name, value]) => `${name}:${value};`),
  ].join("");
  const css = [
    `:root{${vars}}`,
    ":where(*,*::before,*::after){box-sizing:border-box}",
    ":where(html,body){margin:0;padding:0;background:var(--pi-bg);color:var(--pi-ink);font-family:var(--pi-font-ui);line-height:1.5;-webkit-font-smoothing:antialiased}",
    ":where(body){display:flow-root}",
    ":where(a){color:var(--pi-accent-strong)}",
    ":where(.prk-svg-stage){display:flex;justify-content:center;align-items:center}",
    ":where(.prk-svg-stage>svg){display:block;max-width:100%;height:auto}",
    ':where(html:not([data-prk-mode="modal"]),html:not([data-prk-mode="modal"]) body){overflow:hidden}',
    ':where(html:not([data-prk-mode="modal"]) .prk-svg-stage){padding:4px 0}',
    ':where(html[data-prk-mode="modal"],html[data-prk-mode="modal"] body){min-height:100%;overflow:auto}',
    ':where(html[data-prk-mode="modal"] body){padding:18px 20px}',
    ':where(html[data-prk-mode="modal"] .prk-svg-stage){min-height:calc(100vh - 36px);padding:0;justify-content:safe center}',
    ':where(html[data-prk-mode="modal"] .prk-svg-stage>svg[width]){max-width:none;flex-shrink:0}',
  ].join("");
  return `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="${theme.scheme}" data-prk-color-scheme><style data-prk-preview>${css}</style>`;
}

function escapeInlineJson(value: string): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

function buildBridgeScript(channelId: string): string {
  const safeId = escapeInlineJson(channelId);
  const safeReady = escapeInlineJson(HTML_PREVIEW_READY_EVENT);
  const safeHeight = escapeInlineJson(HTML_PREVIEW_HEIGHT_EVENT);
  const safeEscape = escapeInlineJson(HTML_PREVIEW_ESCAPE_EVENT);
  const safeSync = escapeInlineJson(HTML_PREVIEW_SYNC_EVENT);
  return `<script data-prk-preview>(()=>{const id=${safeId};const READY=${safeReady};const HEIGHT=${safeHeight};const ESCAPE=${safeEscape};const SYNC=${safeSync};const root=document.documentElement;let mode=root.dataset.prkMode==="modal"?"modal":"inline";root.dataset.prkMode=mode;let last=0;const measure=()=>{if(mode!=="inline")return;const body=document.body;if(!body)return;const h=Math.ceil(Math.max(body.scrollHeight,body.getBoundingClientRect().height));if(h>0&&h!==last){last=h;window.parent.postMessage({type:HEIGHT,id,height:h},"*");}};const applyTheme=(scheme,vars)=>{if(scheme==="light"||scheme==="dark"){root.style.colorScheme=scheme;let meta=document.querySelector('meta[data-prk-color-scheme]')||document.querySelector('meta[name="color-scheme"]');if(!meta){meta=document.createElement("meta");meta.setAttribute("name","color-scheme");meta.setAttribute("data-prk-color-scheme","");if(document.head)document.head.appendChild(meta);}meta.setAttribute("content",scheme);}if(vars&&typeof vars==="object"){for(const [k,v] of Object.entries(vars)){if(k.startsWith("--pi-")&&typeof v==="string")root.style.setProperty(k,v);}}};window.addEventListener("message",(e)=>{if(e.source!==window.parent)return;const d=e.data;if(!d||typeof d!=="object"||d.type!==SYNC||d.id!==id)return;if(d.mode==="inline"||d.mode==="modal"){const prev=mode;mode=d.mode;root.dataset.prkMode=mode;if(mode==="inline"&&(prev==="modal"||d.remeasure)){if(prev==="modal")window.scrollTo(0,0);last=0;requestAnimationFrame(measure);}}applyTheme(d.scheme,d.vars);});window.addEventListener("keydown",(e)=>{if(mode!=="modal")return;if(e.key==="Escape"&&!e.defaultPrevented&&!e.isComposing)window.parent.postMessage({type:ESCAPE,id},"*");});if(typeof ResizeObserver==="function"&&document.body)new ResizeObserver(measure).observe(document.body);if(typeof MutationObserver==="function"&&document.body)new MutationObserver(measure).observe(document.body,{childList:true,subtree:true,attributes:true});window.addEventListener("load",measure);window.addEventListener("resize",measure);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(measure,()=>{});window.parent.postMessage({type:READY,id},"*");requestAnimationFrame(measure);})();</script>`;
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
  const bodyMatch = BODY_CLOSE.exec(result);
  if (bodyMatch) {
    return `${result.slice(0, bodyMatch.index)}${bodyInject}${result.slice(bodyMatch.index)}`;
  }
  return `${result}${bodyInject}`;
}
