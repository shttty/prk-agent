import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";
import { findFixtureExecutable } from "../../fixtures/gateway/prepare-artifacts.mjs";
import { until } from "../../fixtures/until.mjs";

test("human terminals launch the configured executable on the target with the right integration", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "prk-shell-test-"));
  const previous = process.env.ZDOTDIR;
  process.env.ZDOTDIR = root;
  t.after(async () => {
    if (previous === undefined) delete process.env.ZDOTDIR;
    else process.env.ZDOTDIR = previous;
    await rm(root, { recursive: true, force: true });
  });
  await writeFile(join(root, ".zshenv"), 'export PRK_ZSHENV=loaded\n');
  await writeFile(join(root, ".zshrc"), 'PROMPT="user-zsh> "\nprecmd() { printf "zsh-hook-%s\\n" "$PRK_ZSHENV"; }\n');
  const f = await gatewayFixture(t, { remote: true, config: { terminal: { yieldMs: 3000 }, session: { workerTools: "direct", capabilities: { "lazy:group:tools:package:<inline:terminals>": false } } } });
  await f.stageArtifacts();
  const sessionId = await f.create();
  const terminalTool = async (name, args) => {
    const receipt = await f.send(sessionId, `TOOL ${JSON.stringify({ name, args })}`);
    assert.equal((await f.complete(sessionId, receipt)).status, "completed");
    const result = f.state(sessionId).messages.findLast((message) => message.role === "toolResult");
    assert.equal(result.isError, false, text(result));
    return JSON.parse(text(result));
  };
  const binaryDir = join(f.cwd, "quoted ' shell paths");
  await mkdir(binaryDir);

  for (const name of ["bash", "zsh", "fish", "sh"]) {
    const executable = await findFixtureExecutable(name).catch((error) => {
      if (name !== "fish" && name !== "zsh") throw error;
      return undefined;
    });
    await t.test(`${name} on a remote target`, { skip: executable ? false : `${name} is absent from PATH` }, async () => {
      const shell = join(binaryDir, name);
      await symlink(executable, shell);
      const params = { sessionId, name };
      const opened = await f.request("terminalOpen", { ...params, shell });
      assert.equal(opened.owner, undefined);
      let output = "";
      const unsubscribe = f.client.onTerminalEvent((event, source, terminal) => {
        if (source === sessionId && terminal === name && event.type === "stdout") output += event.data;
      });
      try {
        const snapshot = await f.request("subscribeTerminal", params);
        assert.equal(snapshot.generation, opened.generation);
        output = snapshot.replay + output;
        assert(!output.includes("unavailable; using"));
        if (name === "sh") {
          await f.request("terminalInput", { ...params, data: `printf '\\n<%s:%s:%s>\\n' "$0" "$TERM_PROGRAM" "$COLORTERM"\r` });
          await until(() => output.includes(`<${shell}:prk:truecolor>`), "plain shell argv and environment");
          assert(!output.includes("\x1b]133;"));
        } else {
          await until(() => /\x1b\]133;B(?:\x07|\x1b\\)/u.test(output), `${name} prompt marker`);
          assert.match(output, /\x1b\]133;A(?:;[^\x07\x1b]*)?(?:\x07|\x1b\\)/u);
          if (name === "zsh") {
            assert(output.includes("zsh-hook-loaded"));
            assert(output.includes("user-zsh> "));
            assert(output.includes("\x1b]133;A;cl=line\x07"));
            const listing = await terminalTool("terminal_list", {});
            assert.deepEqual(listing.terminals.find((item) => item.name === name), { name, label: name, owner: "human", integration: "ready" });
            const cwd = join(f.cwd, "终端 space%20");
            await mkdir(cwd);
            await f.request("terminalInput", { ...params, data: `cd -- '${cwd}'\r` });
            await until(() => output.includes(`\x1b]7;kitty-shell-cwd://`) && output.includes(`${cwd}\x07`), "Ghostty's raw OSC 7 cwd");
            const completed = await terminalTool("terminal_textsend", { name, text: "false" });
            assert.deepEqual([completed.status, completed.exit_code, completed.cwd], ["done", 1, cwd]);
            const continuation = output.length;
            const partial = await terminalTool("terminal_textsend", { name, text: "printf '%s\\n' 'continued" });
            assert.equal(partial.status, "running");
            await until(() => /\x1b\]133;P;k=s\x07[^\x07]*\x1b\]133;B\x07/u.test(output.slice(continuation)), "Ghostty PS2 markers");
            const joined = await terminalTool("terminal_textsend", { name, text: "line'" });
            assert.deepEqual([joined.command_id, joined.status, joined.exit_code], [partial.command_id, "done", 0]);
          } else if (name === "bash") {
            const cwd = join(f.cwd, "终端 %20 space\x07\x1b-control");
            await mkdir(cwd);
            const entered = await terminalTool("terminal_textsend", { name, text: `cd -- '${f.cwd}/终端 %20 space'$'\\a\\e-control'` });
            assert.deepEqual([entered.status, entered.exit_code], ["done", 0]);
            await until(() => output.includes(`\x1b]7;file://localhost${f.cwd}/%E7%BB%88%E7%AB%AF%20%2520%20space%07%1B-control\x07`), "Bash OSC 7 protects its framing and escapes literal percent signs");
            const prior = output.length;
            const completed = await terminalTool("terminal_textsend", { name, text: "printf 'safe output'; false" });
            assert.deepEqual([completed.status, completed.exit_code, completed.cwd, completed.output.trim()], ["done", 1, cwd, "safe output"]);
            await until(() => output.slice(prior).includes("\x1b]133;D;1\x07"), "Bash exit marker after entering control-byte cwd");
            assert.deepEqual(Array.from(output.slice(prior).matchAll(/\x1b\]133;D;([^\x07]*)\x07/gu), (match) => match[1]), ["1"]);
          } else {
            await f.request("terminalInput", { ...params, data: "false\r" });
          }
          await until(() => /\x1b\]133;C(?:;[^\x07\x1b]*)?(?:\x07|\x1b\\)[\s\S]*\x1b\]133;D;1(?:\x07|\x1b\\)/u.test(output), `${name} reports exit status`);
        }
      } finally {
        unsubscribe();
        await f.request("unsubscribeTerminal", {});
        await f.request("terminalClose", params);
      }
    });
  }
  const missing = join(f.cwd, "missing-shell");
  const alsoMissing = join(f.cwd, "missing-fallback");
  for (const { name, fallbackShell, chosen } of [
    { name: "named-fallback", fallbackShell: "/bin/sh", chosen: "/bin/sh" },
    { name: "builtin-fallback", fallbackShell: alsoMissing, chosen: "/bin/bash" },
  ]) {
    const params = { name, sessionId };
    await f.request("terminalOpen", { ...params, shell: missing, fallbackShell });
    const snapshot = await f.request("subscribeTerminal", params);
    assert(snapshot.replay.includes(`prk: ${missing} unavailable; using ${chosen}`));
    if (name === "builtin-fallback") {
      assert(snapshot.replay.includes(`prk: ${alsoMissing} unavailable; using ${chosen}`));
      const listing = await terminalTool("terminal_list", {});
      assert.equal(listing.terminals.find((term) => term.name === name).integration, "ready");
    }
    await f.request("unsubscribeTerminal", {});
    await f.request("terminalClose", params);
  }
  const shell = join(f.cwd, "unrunnable");
  await writeFile(shell, "#!/no/such/interpreter\n", { mode: 0o755 });
  await assert.rejects(f.request("terminalOpen", { sessionId, name: "missing", shell }), (error) =>
    error.code === "UNAVAILABLE" && error.details?.reason === "shell-exec" && error.details.shell === shell && !!error.details.error);
  assert.deepEqual((await f.request("terminalsList", { sessionId })).terminals, []);
});
