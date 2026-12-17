import { existsSync, lstatSync, readdirSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parsePrkConfig } from "../../src/config/document/parse-prk-config.ts";
import { removeBindingLimit } from "../pienv-migration/remove-binding-limit.mjs";
import { convertHistory } from "./convert-history.mjs";

export function planMigration(home) {
  if (!home || !isAbsolute(home) || !statSync(home).isDirectory()) throw new Error("--home must be an explicit absolute existing directory");
  home = resolve(home);
  for (const file of ["config.json", "instances.json"]) {
    if (existsSync(join(home, file))) throw new Error(`Migrate ${file} to TOML first`);
  }
  const changes = [];
  const originals = new Map();
  const configPath = join(home, "config.toml");
  const before = existsSync(configPath) ? readText(configPath) : "";
  const { config, text } = removeBindingLimit(before);
  const { session, limits } = parsePrkConfig(config);
  const directory = resolve(home, session.historyDir);
  const base = relative(home, directory);
  if (!base || base === ".." || base.startsWith(`..${sep}`)) throw new Error(`History must be inside --home for backup: ${directory}`);
  const backupName = "before-archive";
  const files = readdirSync(directory).filter((name) => name.endsWith(".jsonl")).sort();
  for (const name of files) {
    const path = join(directory, name);
    const original = readText(path);
    stage(path, original, convertHistory(path, original, limits));
  }
  stage(configPath, before, text);
  const backup = join(home, backupName);
  if (changes.length && existsSync(backup)) throw new Error(`Backup already exists: ${backup}; inspect the previous migration before retrying`);
  const preservation = changes.map(({ path }) => relative(home, path));
  return { home, directory, scanned: files.length, changes, originals, backupName, preservation };

  function stage(path, original, text) {
    if (text === original) return;
    const stat = lstatSync(path);
    if (!stat.isFile()) throw new Error(`Cannot replace a non-regular file: ${path}`);
    originals.set(path, original);
    changes.push({ path, text, mode: stat.mode & 0o777 });
  }
}

function readText(path) {
  const bytes = readFileSync(path);
  const text = bytes.toString("utf8");
  if (!bytes.equals(Buffer.from(text))) throw new Error(`Invalid UTF-8: ${path}`);
  return text;
}
