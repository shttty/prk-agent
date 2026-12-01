import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, isAbsolute, join } from "node:path";
import test from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { until } from "../../fixtures/until.mjs";

const binaries = process.env.PI_TEST_OLD_BASH?.split(delimiter) ?? [];
const marker = (code) => `\x1b]133;${code}\x07`;

test("Bash prompt hooks on pre-5.1 PTYs", { skip: binaries.length ? false : "Set PI_TEST_OLD_BASH to absolute Bash binary paths" }, async (t) => {
  const home = await mkdtemp(join(tmpdir(), "prk-bash-"));
  const shell = join(home, "bash");
  const previousHome = process.env.HOME;
  t.after(async () => {
    if (previousHome === undefined) delete process.env.HOME;
    else process.env.HOME = previousHome;
    await rm(home, { recursive: true, force: true });
  });
  process.env.HOME = home;
  const remoteHome = join(home, "remote");
  await mkdir(remoteHome);
  const profile = `
export PATH="$HOME:$PATH"
HISTCONTROL=
HISTSIZE=1000
PROMPT_COMMAND='last_prompt_status=$?
PS1="profile-$BASH_VERSION-$last_prompt_status> " # end of user hook'
`;
  await writeFile(join(home, ".bash_profile"), profile);
  await writeFile(join(remoteHome, ".bash_profile"), profile);
  // Replace only the SSH transport; run prk_ssh's actual payload in the same PTY.
  await writeFile(join(home, "ssh"), `#!/bin/sh
[ "$1" = -t ] && [ "$2" = fixture ] || exit 64
export PATH="$HOME:$PATH" HOME="$HOME/remote"
exec /bin/sh -c "$3"
`, { mode: 0o755 });
  const f = await gatewayFixture(t, { config: { session: { capabilities: { "lazy:group:tools:package:<inline:terminals>": false } } } });
  await f.stageArtifacts();
  const sessionId = await f.create();
  const cwd = join(f.cwd, "with space%");
  await mkdir(cwd);
  const send = async (name, input) => {
    const receipt = await f.send(sessionId, `TOOL ${JSON.stringify({ name: "terminal_textsend", args: { name, text: input, yield_s: 3 } })}`);
    assert.equal((await f.complete(sessionId, receipt)).status, "completed");
    const result = f.state(sessionId).messages.findLast((message) => message.role === "toolResult");
    assert.equal(result.isError, false, text(result));
    return JSON.parse(text(result));
  };

  for (const [index, binary] of binaries.entries()) await t.test(binary, async (t) => {
    assert(isAbsolute(binary));
    const version = execFileSync(binary, ["--noprofile", "--norc", "-c", 'printf %s "$BASH_VERSION"'], { encoding: "utf8" });
    await symlink(binary, shell);
    t.after(() => rm(shell));
    for (const owner of ["human", "model"]) await t.test(owner, async () => {
      const name = `${owner}-${index}`;
      const params = { sessionId, name };
      if (owner === "human") await f.request("terminalOpen", { ...params, shell });
      else await send(name, "");
      let output = "";
      const unsubscribe = f.client.onTerminalEvent((event, source, terminal) => {
        if (source === sessionId && terminal === name && event.type === "stdout") output += event.data;
      });
      try {
        output = (await f.request("subscribeTerminal", params)).replay + output;
        if (owner === "model") {
          const hop = await send(name, "prk_ssh fixture");
          assert.deepEqual([hop.status, hop.exit_code], ["done", null]);
        }
        const ready = `profile-${version}-0> ${marker("B")}`;
        await until(() => output.includes(ready), `${owner} Bash ${version} readiness (OSC 133 B)`, 3_000);
        const before = output.length;
        const command = `cd -- 'with space%'; (exit 37) # Bash ${version}`;
        const finished = await send(name, command);
        assert.deepEqual([finished.status, finished.exit_code], ["done", 37]);
        const prompt = `profile-${version}-37> ${marker("B")}`;
        await until(() => output.includes(prompt, before), `${owner} user hook restores PS1 with status 37 and OSC 133 B`, 3_000);
        let offset = before;
        for (const token of [marker("C"), marker("D;37"), `\x1b]7;file://localhost${f.cwd}/with%20space%25\x07`, marker("A"), prompt]) {
          const found = output.indexOf(token, offset);
          assert(found >= offset, `Expected ${JSON.stringify(token)} in ${JSON.stringify(output.slice(before))}`);
          offset = found + token.length;
        }
        const next = await send(name, `printf '<%s>' "$last_prompt_status"`);
        assert.deepEqual([next.output.trim(), next.cwd], ["<37>", cwd]);
        if (owner === "model") assert((await readFile(join(remoteHome, ".bash_history.prk-model"), "utf8")).includes(command));
      } finally {
        unsubscribe();
        await f.request("unsubscribeTerminal", {});
        await f.request("terminalClose", params);
      }
    });
  });
});
