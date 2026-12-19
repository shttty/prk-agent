export type Hop = { host: string; port: string };
const ssh = "ssh -T -e none -oBatchMode=yes";
// Keep nested quoting bounded by the default Gateway sshCommandChars budget.
const commandLimit = 2048;

export function buildLogin(rows: Hop[], proxy: boolean) {
  const jumps: string[] = [];
  const logins: string[] = [];
  const last = rows.length - 1;
  for (const [index, row] of rows.entries()) {
    const host = row.host.trim();
    const port = row.port;
    if (!host && !port && last === 0) return { command: "" };
    const match = /^(?:[a-zA-Z0-9_][a-zA-Z0-9_.-]*@)?([a-zA-Z0-9_][a-zA-Z0-9_.-]*|[a-fA-F0-9.]*:[a-fA-F0-9:.]+|\[[a-fA-F0-9.]*:[a-fA-F0-9:.]+\])$/.exec(host);
    const address = match?.[1] ?? "";
    const ipv6 = address.includes(":");
    const bare = address.replace(/^\[(.+)\]$/, "$1");
    if (!match || (ipv6 && !URL.canParse(`http://[${bare}]/`))) {
      return { command: "", error: "host" as const, index };
    }
    if (port && (!/^\d{1,5}$/.test(port) || Number(port) < 1 || Number(port) > 65535)) {
      return { command: "", error: "port" as const, index };
    }
    const user = host.slice(0, -address.length);
    if (proxy && index !== last) {
      jumps.push(user + (ipv6 ? `[${bare}]` : bare) + (port ? `:${Number(port)}` : ""));
    } else {
      const jump = jumps.length ? ` -J '${jumps.join(",")}'` : "";
      logins.push(`${ssh}${jump}${port ? ` -p ${Number(port)}` : ""} ${user}${bare}`);
    }
  }
  let command = "";
  for (const login of logins.reverse()) {
    // Only generated tokens reach this layer; no expansions ($ or backticks) are possible.
    const nested = command.includes("'") ? `"${command.replace(/["\\]/g, "\\$&")}"` : `'${command}'`;
    command = command ? `${login} ${nested}` : login;
    if (command.length > commandLimit) return { command: "", error: "length" as const };
  }
  return { command };
}
