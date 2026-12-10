import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { collectBuiltinTools } from "../../test/fixtures/schemas/collect-builtin-tools.mjs";

const MAX_RULE_CHARS = 100;
const FORBIDDEN = ["因为", "由于", "所以", "目前", "现在", "原型", "待修", "TODO", "以前", "曾经", "历史", "例如", "比如"];
const RULE = /^- `((?:GEN|WEB|KER|TGT|REQ|ORD|LIFE)-[1-9]\d*)` .*?(?:必须|不得).+$/;
const REFERENCE = /\b(?:GEN|WEB|KER|TGT|IF|REQ|ORD|LIFE|PERS|CFG)-[1-9]\d*\b/gi;
const SCROLLBAR_EXEMPT = "web/design-system/element-styles/element-styles.css";
const FORBIDDEN_SCROLLBAR = /(?<![-\w])scrollbar-width\s*:\s*thin\b|(?<![-\w])scrollbar-color\s*:/i;
const root = fileURLToPath(new URL("../../", import.meta.url));
const content = await readFile(path.join(root, "docs/contract.md"), "utf8");
const lines = content.split("\n");
if (lines.at(-1) === "") lines.pop();
const ids = new Set();
const errors = [];
if (lines.length > 250) errors.push(`contract.md: ${lines.length} lines exceeds 250`);
for (const [index, line] of lines.entries()) {
  for (const word of FORBIDDEN) if (line.includes(word)) errors.push(`contract.md:${index + 1}: forbidden ${word}`);
  if (!line.trim() || /^#{1,2} /.test(line)) continue;
  const match = line.match(RULE);
  if ([...line].length > MAX_RULE_CHARS) errors.push(`contract.md:${index + 1}: rule exceeds ${MAX_RULE_CHARS} characters`);
  if (!match) errors.push(`contract.md:${index + 1}: invalid rule format`);
  else if (ids.has(match[1])) errors.push(`contract.md:${index + 1}: duplicate ${match[1]}`);
  else ids.add(match[1]);
}
if (!ids.size) errors.push("contract.md: no rules");
async function scan(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", ".git", "package-lock.json"].includes(entry.name) || entry.isSymbolicLink()) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await scan(file);
    else if (/\.(?:md|mdx|[cm]?[jt]sx?|py|json|html|css|ya?ml|txt)$/.test(entry.name)) {
      const text = await readFile(file, "utf8");
      const rel = path.relative(root, file).replaceAll("\\", "/");
      for (const match of text.matchAll(REFERENCE)) if (!ids.has(match[0].toUpperCase())) errors.push(`${rel}: unknown rule ${match[0]}`);
      if (rel.startsWith("web/") && rel.endsWith(".css") && rel !== SCROLLBAR_EXEMPT) {
        const clean = text.replace(/\/\*[\s\S]*?\*\//g, "");
        const hit = clean.match(FORBIDDEN_SCROLLBAR);
        if (hit) errors.push(`${rel}: forbidden ${hit[0].trim()} (disables ::-webkit-scrollbar on Chromium)`);
      }
    }
  }
}
for (const dir of ["docs", "src", "web", "test"]) await scan(path.join(root, dir));
const tools = collectBuiltinTools();
for (const { name, parameters, outputSchema } of tools) {
  for (const path of [...patternPaths(parameters, `${name}.parameters`), ...patternPaths(outputSchema, `${name}.outputSchema`)]) {
    errors.push(`${path}: pattern is not allowed in built-in tool schemas`);
  }
}
if (errors.length) throw new Error(errors.join("\n"));
console.log(`contract: ${ids.size} unique rules, ${lines.length}/250 lines, references valid; no schema patterns in ${tools.length} built-in tools`);

function* patternPaths(schema, path) {
  if (typeof schema !== "object" || schema === null) return;
  for (const [key, value] of Object.entries(schema)) {
    const child = `${path}.${key}`;
    if (key === "pattern") yield child;
    else yield* patternPaths(value, child);
  }
}
