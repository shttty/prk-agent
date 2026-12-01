// OpenSSH 10.6 ssh(1) option synopsis, including the standalone -Q form.
const flags = "46AaCfGgKkMNnqsTtVvXxYyZ";
const takesArgument = "BbcDEeFIiJLlMmOoPpRSwWQ";
const notLogin = "NfWTOGVQ";

export function isPlainSshLogin(text: string): boolean {
  const prefix = /^[ \t]*ssh[ \t]+/.exec(text);
  if (!prefix || /[|;&<>`$()\r\n]/.test(text)) return false;
  const args = literalArgs(text.slice(prefix[0].length));
  const destination = args?.pop();
  if (!args || !destination || destination.startsWith("-")) return false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === "--") return i + 1 === args.length;
    if (!arg.startsWith("-") || arg.length === 1) return false;
    for (let j = 1; j < arg.length; j++) {
      const flag = arg.charAt(j);
      if (notLogin.includes(flag)) return false;
      if (takesArgument.includes(flag)) {
        if (j + 1 === arg.length && ++i === args.length) return false;
        break;
      }
      if (!flags.includes(flag)) return false;
    }
  }
  return true;
}

function literalArgs(text: string): string[] | undefined {
  const args: string[] = [];
  let end = 0;
  for (const match of text.matchAll(/((?:[^ \t'"\\*?{}]|'[^']*'|"(?:[^"\\]|\\.)*"|\\.)+)[ \t]*/gy)) {
    const word = match[1]!;
    if (word.startsWith("#")) return undefined;
    args.push(word.replace(/'([^']*)'|"((?:[^"\\]|\\.)*)"|\\(.)/g,
      (_, single, double, escaped) => single ?? double?.replace(/\\(["\\])/g, "$1") ?? escaped));
    end += match[0].length;
  }
  return end === text.length ? args : undefined;
}
