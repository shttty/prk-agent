import { readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

export async function findLocaleDrift(root) {
  const directory = path.join(root, "web/i18n/locales");
  const expected = await resources(directory, "zh-CN");
  for (const [key, text] of expected) {
    if (key.endsWith("_other")) expected.set(key.replace(/_other$/, "_one"), text);
  }
  const errors = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "zh-CN") continue;
    const prefix = `web/i18n/locales/${entry.name}`;
    let actual;
    try {
      actual = await resources(directory, entry.name);
    } catch (error) {
      errors.push(`${prefix}: ${error.message}`);
      continue;
    }
    for (const [key, reference] of expected) {
      const text = actual.get(key);
      if (text === undefined) {
        errors.push(`${prefix}: missing ${key}`);
        continue;
      }
      if (!text.trim()) errors.push(`${prefix}: empty ${key}`);
      if (/[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef]/u.test(text)) {
        errors.push(`${prefix}: CJK in ${key}`);
      }
      const required = variables(reference);
      const supplied = variables(text);
      const plural = /_(one|other)$/.test(key);
      if (supplied !== required && !(plural && supplied === required.split(",").filter(name => name !== "count").join(","))) {
        errors.push(`${prefix}: ${key} variables [${supplied}] differ from zh-CN [${required}]`);
      }
    }
    for (const key of actual.keys()) if (!expected.has(key)) errors.push(`${prefix}: extra ${key}`);
  }
  return errors;
}

async function resources(directory, locale) {
  const file = path.join(directory, locale, `${locale.toLowerCase()}-resources.ts`);
  const { default: tree } = await import(pathToFileURL(file).href);
  return new Map(leaves(tree, ""));
}

function leaves(node, prefix) {
  return Object.entries(node).flatMap(([name, value]) =>
    typeof value === "string" ? [[prefix + name, value]] : leaves(value, `${prefix}${name}.`));
}

function variables(text) {
  return [...text.matchAll(/\{\{\s*([\w.]+)[^}]*\}\}/g)].map(match => match[1]).sort().join(",");
}
