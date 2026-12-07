const tokens = /#[^\r\n]*|(?:[rubf]{1,2})?(?:"{3}(?:\\[\s\S]|(?!"{3})[^\\])*"{3}|'{3}(?:\\[\s\S]|(?!'{3})[^\\])*'{3}|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*')|[A-Za-z_]\w*|\d+|[^\s]/gi;
const fileCalls = new Set(["read", "write", "edit", "grep", "glob", "ls"]);
const printedCalls = new Set(["bash", "read", "grep", "edit", "write"]);
const helperName = /^(?:put|sub|replace|(?:read|write|edit|load|save|patch|replace|put|append|update)_(?:file|text|path|bytes))$/i;
const fileShellCommand = /(?:^|[;|&\n(])\s*(?:(?:command|sudo|env)\s+)*(?:[\w./-]+\/)?(?:cat|head|tail|sed|rg)(?=\s|[<>;|&)]|$)|\{\s*tool_bin\(\s*["'](?:cat|head|tail|sed|rg)["']\s*\)\s*\}|<</;

export function countCellCode(code, stats, searchRun) {
  if (typeof code !== "string") return 0;
  const parts = [...code.matchAll(tokens)].filter(([part]) => !part.startsWith("#"));
  const at = (i) => parts[i]?.[0];
  const bare = (i) => at(i - 1) !== "." || at(i - 2) === "__prk__";
  const definitions = [];
  let sawOperation = false;
  for (let i = 0; i < parts.length; i++) {
    const name = at(i);
    const offset = parts[i].index;
    if (definitions.length || name === "def") {
      const prefix = code.slice(code.lastIndexOf("\n", offset - 1) + 1, offset);
      if (!prefix.trim()) while (definitions.length && prefix.length <= definitions.at(-1).indent) definitions.pop();
      if (name === "def" && at(i + 2) === "(") {
        const indent = prefix.search(/\S/);
        const counted = helperName.test(at(i + 1));
        if (counted) stats.bypasses.customFileHelpers++;
        definitions.push({ indent: indent === -1 ? prefix.length : indent, signatureEnd: afterArguments(parts, i + 2), counted });
        i++;
        continue;
      }
    }
    if (at(i + 1) !== "(" || !/^[A-Za-z_]\w*$/.test(name)) continue;
    const gateway = at(i - 1) === "." && at(i - 2) === "gateway";
    const host = at(i - 1) === "." && at(i - 2) === "host";
    const proper = bare(i) && fileCalls.has(name);
    const open = name === "open" && (bare(i) || at(i - 2) === "builtins");
    const pathEnd = name === "Path" ? afterArguments(parts, i + 1) : -1;
    const pathMethod = at(pathEnd) === "." && at(pathEnd + 2) === "(" && /^(?:read_text|write_text)$/.test(at(pathEnd + 1));
    const shell = name === "bash" && bare(i);
    const shellToken = at(i + (at(i + 2) === "command" && at(i + 3) === "=" ? 4 : 2));
    const shellBody = shell && shellToken?.match(/^[rubf]*(["']{3}|["'])([\s\S]*)\1$/i)?.[2];
    const shellBypass = Boolean(shellBody && fileShellCommand.test(shellBody.replace(/\\n/g, "\n")));

    if (proper) stats.properCalls++;
    if (open) stats.bypasses.directOpen++;
    if (pathMethod) stats.bypasses.pathTextMethods++;
    if (shellBypass) stats.bypasses.shellFileCommands++;
    if (proper || open || pathMethod || shellBypass) for (const def of definitions) {
      if (!def.counted && i >= def.signatureEnd) {
        stats.bypasses.customFileHelpers++;
        def.counted = true;
      }
    }
    if (name === "print" && at(i - 1) !== ".") {
      const wrapped = at(i + 2) === "__prk__" && at(i + 3) === "." ? i + 4 : i + 2;
      if (printedCalls.has(at(wrapped)) && at(wrapped + 1) === "(") stats.printWrappedCalls++;
    }
    if (gateway && name === "search") {
      stats.gatewaySearchCalls++;
      if (searchRun === 1) stats.consecutiveSearchStreaks++;
      searchRun = Math.min(2, searchRun + 1);
      sawOperation = true;
    } else if (gateway || host || proper || open || pathMethod || shell) {
      searchRun = 0;
      sawOperation = true;
    }
  }
  return sawOperation ? searchRun : 0;
}

function afterArguments(parts, open) {
  let depth = 0;
  for (let i = open; i < parts.length; i++) {
    if (parts[i][0] === "(") depth++;
    if (parts[i][0] === ")" && --depth === 0) return i + 1;
  }
  return parts.length;
}
