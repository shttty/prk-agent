import assert from "node:assert/strict";
import test from "node:test";
import { isPlainSshLogin } from "../../../src/workspace/model-terminals/output/is-plain-ssh-login.ts";

test("detects direct OpenSSH logins with standalone, bundled and attached options", () => {
  for (const text of [
    "ssh localhost",
    "ssh -i k -o A=b -p 22 user@h",
    "ssh -J j h",
    "  ssh\t-vti'my key' -p22 user@h ",
    'ssh -o "ProxyCommand=ssh -W %h:%p jump" h',
    "ssh -e - -- h",
  ]) assert.equal(isPlainSshLogin(text), true, text);
});

test("ignores SSH commands that are not standalone interactive logins", () => {
  for (const text of [
    "ssh h ls", "ssh h -p 22", "ssh -N -L 1:a:2 h",
    "ssh -vf h", "ssh -W host:22 jump", "ssh -T h", "ssh -O check h", "ssh -G h", "ssh -V", "ssh -Q cipher",
    "ssh h <<EOF", "ssh h | cat", "ssh h; exit", "ssh h &", "ssh h >out", "ssh $(hostname)", "ssh `hostname`",
    "ssh (hostname)", "ssh h\nexit", "ssh #host", "ssh {h,j}", "ssh 'h",
    "command ssh h", "prk_ssh h", "'ssh' h", "ssh -z h", "ssh -vz h", "ssh --unknown h", "ssh -p 22", "ssh",
  ]) assert.equal(isPlainSshLogin(text), false, text);
});
