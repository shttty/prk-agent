import assert from "node:assert/strict";
import test from "node:test";
import { RemoteError } from "@earendil-works/pi-env";
import { deleteFile } from "../../../src/workspace/target-files/delete.ts";

function fakeOp({ home = "/home/user", kinds = {}, realpaths = {}, rmError = null } = {}) {
  const calls = [];
  const op = {
    home,
    options: {},
    requestOptions: {},
    connection: {
      async request(method, fields) {
        calls.push({ method, fields });
        if (method === "lstat") {
          const kind = kinds[fields.path];
          if (!kind) throw new RemoteError({ code: "ENOENT", message: `ENOENT: ${fields.path}` });
          return { json: { kind }, payload: new Uint8Array(), session: 1 };
        }
        if (method === "realpath") {
          const resolved = realpaths[fields.path];
          if (resolved === null) throw new RemoteError({ code: "ENOENT", message: `ENOENT: ${fields.path}` });
          return { json: { path: resolved ?? fields.path }, payload: new Uint8Array(), session: 1 };
        }
        if (method === "rm") {
          if (rmError) throw rmError;
          return { json: {}, payload: new Uint8Array(), session: 1 };
        }
        throw new Error(`unexpected method ${method}`);
      },
    },
  };
  return { op, calls };
}

test("deleteFile deletes directories recursively with force:false and files/symlinks non-recursively", async () => {
  const dirCase = fakeOp({ kinds: { "/work/proj/sub": "directory" } });
  assert.deepEqual(await deleteFile(dirCase.op, "/work/proj/sub", "/work/proj"), { path: "/work/proj/sub" });
  assert.deepEqual(dirCase.calls.at(-1), { method: "rm", fields: { path: "/work/proj/sub", recursive: true, force: false } });

  const fileCase = fakeOp({ kinds: { "/work/proj/a.txt": "file" } });
  assert.deepEqual(await deleteFile(fileCase.op, "/work/proj/a.txt", "/work/proj"), { path: "/work/proj/a.txt" });
  assert.deepEqual(fileCase.calls, [
    { method: "lstat", fields: { path: "/work/proj/a.txt" } },
    { method: "rm", fields: { path: "/work/proj/a.txt", recursive: false, force: false } },
  ]);

  // Symlink pointing to home or cwd only unlinks itself and never resolves realpath or sets recursive:true.
  const linkCase = fakeOp({
    kinds: { "/work/proj/link-home": "symlink" },
    realpaths: { "/work/proj/link-home": "/home/user" },
  });
  assert.deepEqual(await deleteFile(linkCase.op, "/work/proj/link-home", "/work/proj"), { path: "/work/proj/link-home" });
  assert.deepEqual(linkCase.calls, [
    { method: "lstat", fields: { path: "/work/proj/link-home" } },
    { method: "rm", fields: { path: "/work/proj/link-home", recursive: false, force: false } },
  ]);
});

test("deleteFile rejects /, home, cwd and their ancestors both lexically and canonically", async () => {
  for (const blocked of ["/", "/home/user", "/home", "/work/proj", "/work"]) {
    const { op, calls } = fakeOp();
    await assert.rejects(() => deleteFile(op, blocked, "/work/proj"), { code: "INVALID_REQUEST" });
    assert.equal(calls.length, 0, `${blocked} must be rejected before touching target`);
  }

  // cwd is a symlink to /real/work/proj: deleting /real/work must be blocked via canonical path.
  const viaCwdAlias = fakeOp({
    kinds: { "/real/work": "directory" },
    realpaths: { "/links/proj": "/real/work/proj", "/real/work": "/real/work" },
  });
  await assert.rejects(() => deleteFile(viaCwdAlias.op, "/real/work", "/links/proj"), { code: "INVALID_REQUEST" });
  assert.equal(viaCwdAlias.calls.some((call) => call.method === "rm"), false);

  // Parent symlink resolves to target home: must be blocked before recursive rm.
  const viaHomeParentLink = fakeOp({
    kinds: { "/work/proj/h/user": "directory" },
    realpaths: { "/work/proj/h/user": "/home/user" },
  });
  await assert.rejects(() => deleteFile(viaHomeParentLink.op, "/work/proj/h/user", "/work/proj"), { code: "INVALID_REQUEST" });
  assert.equal(viaHomeParentLink.calls.some((call) => call.method === "rm"), false);

  // A missing target home does not prevent deleting a normal directory under cwd.
  const missingHome = fakeOp({
    kinds: { "/work/proj/tmp": "directory" },
    realpaths: { "/home/user": null },
  });
  await deleteFile(missingHome.op, "/work/proj/tmp", "/work/proj");
  assert.deepEqual(missingHome.calls.at(-1), { method: "rm", fields: { path: "/work/proj/tmp", recursive: true, force: false } });
});

test("deleteFile surfaces missing paths and permission errors without swallowing them", async () => {
  const missing = fakeOp();
  await assert.rejects(() => deleteFile(missing.op, "/work/proj/absent", "/work/proj"), { code: "NOT_FOUND" });

  const denied = fakeOp({
    kinds: { "/work/proj/locked": "directory" },
    rmError: new RemoteError({ code: "EACCES", message: "EACCES: permission denied" }),
  });
  await assert.rejects(() => deleteFile(denied.op, "/work/proj/locked", "/work/proj"), (error) => {
    assert.equal(error.code, "HOST_ERROR");
    assert.equal(error.details?.reason, "forbidden");
    return true;
  });
});
