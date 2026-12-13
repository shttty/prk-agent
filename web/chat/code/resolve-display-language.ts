import type { BundledLanguage } from "shiki/langs";
import type { HighlightQuery } from "./code-types.ts";

declare const __SHIKI_LANGUAGES__: [string, BundledLanguage][];
const languages = new Map(__SHIKI_LANGUAGES__);
const fenceNames = new Map<string, BundledLanguage>([
  ["python3", "python"], ["c++", "cpp"], ["c#", "csharp"], ["f#", "fsharp"],
  ["objective-c++", "objective-cpp"], ["shell-session", "shellsession"],
]);

// Shiki publishes grammar ids and aliases, not filename associations.
const files: [RegExp, BundledLanguage][] = [
  [/^(?:dockerfile|containerfile)(?:\.|$)/i, "docker"],
  [/^(?:gnu|bsd)?makefile(?:\.|$)/i, "make"],
  [/^cmakelists\.txt$/i, "cmake"],
  [/^\.env(?:\.|$)/i, "dotenv"],
  [/^\.?(?:bashrc|bash_profile|bash_login|bash_logout|profile|zshrc|zprofile|zshenv|zlogin|zlogout)$/i, "shellscript"],
  [/^nginx\.conf$/i, "nginx"],
  [/^(?:tsconfig|jsconfig)(?:\..+)?\.json$/i, "jsonc"],
  [/^(?:gemfile|rakefile)$/i, "ruby"],
];

const extensions = new Map<string, BundledLanguage>([
  ["h", "c"], ["ino", "c"], ["cc", "cpp"], ["c++", "cpp"], ["cxx", "cpp"],
  ["hh", "cpp"], ["h++", "cpp"], ["hpp", "cpp"], ["hxx", "cpp"], ["ipp", "cpp"],
  ["m", "objective-c"], ["mm", "objective-cpp"], ["csx", "csharp"],
  ["pyi", "python"], ["pyw", "python"], ["psd1", "powershell"], ["psm1", "powershell"],
  ["ksh", "shellscript"], ["env", "dotenv"], ["mk", "make"], ["mkd", "markdown"],
  ["htm", "html"], ["xhtml", "html"], ["svg", "xml"], ["xsd", "xml"], ["map", "json"],
  ["ndjson", "jsonl"], ["patch", "diff"], ["pl", "perl"], ["ex", "elixir"], ["exs", "elixir"],
  ["service", "systemd"], ["timer", "systemd"], ["socket", "systemd"],
]);

export function resolveDisplayLanguage(query?: HighlightQuery | null): BundledLanguage | undefined {
  const name = query?.name?.trim().toLowerCase();
  if (name) return fenceNames.get(name) ?? languages.get(name);
  const basename = query?.filename?.split(/[\\/]/).pop();
  if (!basename) return undefined;
  for (const [pattern, language] of files) {
    if (pattern.test(basename)) return language;
  }
  const dot = basename.lastIndexOf(".");
  if (dot < 0) return "log";
  const suffix = basename.slice(dot + 1);
  if (suffix === "C" || suffix === "H") return "cpp";
  const extension = suffix.toLowerCase();
  return extensions.get(extension) ?? languages.get(extension) ?? "log";
}
