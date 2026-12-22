import path from "node:path";
import { pathToFileURL } from "node:url";

const RESOURCES = "web/i18n/locales/zh-CN/zh-cn-resources.ts";
const PLURAL = /_(?:zero|one|two|few|many|other)$/;
const QUOTED_KEY = /["'`]([A-Za-z]\w*(?:\.\w+)+)["'`]/g;

/** Keys of the reference locale that no web/ source names as a whole string literal (tsc rejects the opposite case).
 * Plural forms (`retryIn_other`) count as their base key. */
export async function findUnusedUiTextKeys(root, sources) {
  const { default: resources } = await import(pathToFileURL(path.join(root, RESOURCES)).href);
  const used = new Set();
  for (const text of sources) for (const match of text.matchAll(QUOTED_KEY)) used.add(match[1]);
  // Wire, native code and ID keys are dynamic; typed locale records check completeness.
  const { wire, ...literal } = resources;
  const keys = new Set(leafKeys(literal, "").map((key) => key.replace(PLURAL, "")));
  return [...keys].filter((key) => !used.has(key) && !/^(?:theme\.contrast|delegation\.builtin|capabilities\.builtinGroup|nativeActions\.code)\./u.test(key));
}

function leafKeys(node, prefix) {
  return Object.entries(node).flatMap(([name, value]) => typeof value === "string" ? [prefix + name] : leafKeys(value, `${prefix}${name}.`));
}
