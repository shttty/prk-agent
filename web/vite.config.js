import { defineConfig } from "vite";
import { bundledLanguagesInfo } from "shiki/langs";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
// Production runs a single `node src/main.ts web` process serving both /api and
// web/dist. Vite is kept only for frontend dev HMR (`npm --prefix web run dev`)
// and browser tests: the dev server proxies /api to PRK_API (default
// http://127.0.0.1:8787) and presents requests from this page as the backend's
// own origin. Any other Origin is forwarded unchanged so cross-site mutations fail.
const api = new URL(process.env.PRK_API ?? "http://127.0.0.1:8787").origin;
const allowedHosts = (process.env.PRK_ALLOWED_HOSTS ?? "").split(",").map((host) => host.trim()).filter(Boolean);
const proxy = {
  "/api": {
    target: api,
    changeOrigin: true,
    ws: true, // terminals are WebSockets; the same bypass rewrites their Origin
    bypass(request) {
      const origin = URL.parse(request.headers.origin ?? "");
      if (origin && (origin.protocol === "http:" || origin.protocol === "https:") && origin.host === request.headers.host) {
        request.headers.origin = api;
      }
    },
  },
};

// @chinese-fonts/maple-mono-cn names every style "Maple Mono CN" (weight/style tell them apart). The stacks in
// design-system/tokens/tokens.css use app-owned names like the other bundled faces, so the package's CSS is renamed
// at build time (this file only; node_modules stays untouched). Maple draws CJK two Latin columns wide (1.2em at a
// 0.6em Latin advance) for terminal grids; in wrapped code that reads as wide letter-spacing. Each face is therefore
// also declared as "PRK Maple Mono Code" without the CJK code points, so --pi-font-mono takes Latin from Maple (same
// files) and CJK from Noto Sans SC at its natural 1em.
const CJK = [[0x2e80, 0x9fff], [0xac00, 0xd7af], [0xf900, 0xfaff], [0xfe10, 0xfe1f], [0xfe30, 0xfe4f], [0xff00, 0xffef], [0x20000, 0x3ffff]];
const withoutCjk = (ranges) => ranges.split(",").flatMap((range) => {
  const [from, to = from] = range.trim().replace(/^U\+/i, "").split("-");
  let pieces = [[parseInt(from.replaceAll("?", "0"), 16), parseInt(to.replaceAll("?", "F"), 16)]];
  for (const [low, high] of CJK) pieces = pieces.flatMap(([a, b]) => b < low || a > high ? [[a, b]] : [[a, low - 1], [high + 1, b]].filter(([x, y]) => x <= y));
  return pieces.map(([a, b]) => `U+${a.toString(16).toUpperCase()}${a === b ? "" : `-${b.toString(16).toUpperCase()}`}`);
}).join(",");
const mapleFamily = {
  postcssPlugin: "prk-maple-family",
  AtRule: {
    "font-face"(rule) {
      if (!/@chinese-fonts[\\/]maple-mono-cn[\\/]/.test(rule.source?.input.file ?? "")) return;
      let family;
      rule.walkDecls("font-family", (decl) => { family = decl.value; });
      // A renamed face or its copy is visited again after the change.
      if (family !== '"Maple Mono CN"' && family !== "'Maple Mono CN'" && family !== "Maple Mono CN") return;
      rule.walkDecls("font-family", (decl) => { decl.value = '"PRK Maple Mono CN"'; });
      let range;
      rule.walkDecls("unicode-range", (decl) => { range = withoutCjk(decl.value); });
      if (range === "") return;
      const code = rule.clone();
      code.walkDecls("font-family", (decl) => { decl.value = '"PRK Maple Mono Code"'; });
      code.walkDecls("unicode-range", (decl) => { decl.value = range; });
      rule.after(code);
    },
  },
};

// Vite serves workers through the client optimizer in dev. The decoder's browser export
// creates an element at import time; its default and worker exports share the DOM-free implementation.
const decoder = "decode-named-character-reference";
const workerDecoder = fileURLToPath(import.meta.resolve(decoder));
export default defineConfig({
  // Expose only standalone grammar names to the UI. The lazy imports live exclusively in the worker.
  define: { __SHIKI_LANGUAGES__: JSON.stringify(bundledLanguagesInfo.flatMap(({ id, aliases }) =>
    [id, ...(aliases ?? [])].map(name => [name, id]))) },
  worker: {
    format: "es",
    plugins: () => [{ name: "worker-decoder", enforce: "pre", resolveId: id => id === decoder ? workerDecoder : null }],
  },
  // Pre-scan worker imports so the first highlighted view does not invalidate its own chunk URLs.
  optimizeDeps: { entries: ["index.html", "chat/code/highlight-worker.ts"] },
  root: fileURLToPath(new URL(".", import.meta.url)),
  plugins: [react(), {
    name: "dev-worker-decoder", apply: "serve",
    config: () => ({ resolve: { alias: { [decoder]: workerDecoder } } }),
  }],
  // Keep every webfont subset a separate file instead of a data: URI, so a
  // host that adds a CSP does not have to allow data: fonts.
  build: {
    outDir: "dist", emptyOutDir: true, assetsInlineLimit: 0,
    // Keep stable @font-face tables cacheable across app style changes, without a second loading phase.
    rolldownOptions: { input: ["index.html", "login.html"], output: { codeSplitting: { groups: [
      { name: "fonts", test: /design-system\/tokens\/fonts\.css$/ },
    ] } } },
  },
  css: { postcss: { plugins: [mapleFamily] } },
  server: { proxy, allowedHosts },
});
