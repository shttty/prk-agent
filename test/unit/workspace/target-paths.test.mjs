import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_LIMITS_OPTIONS } from "../../../src/config/limits/limits-options.ts";
import { DEFAULT_REFERENCES_OPTIONS } from "../../../src/config/references/references-options.ts";
import { DEFAULT_WORKSPACE_OPTIONS } from "../../../src/config/workspace/workspace-options.ts";
import { DEFAULT_TARGET_CONNECTION_OPTIONS } from "../../../src/config/target-connection/target-connection-options.ts";
import { RemoteError } from "@earendil-works/pi-env";
import { resolveReference } from "../../../src/workspace/target-paths/resolve-reference.ts";
import { validateHomePath } from "../../../src/workspace/target-paths/validate-home-path.ts";
import { expandHomePath } from "../../../src/workspace/target-paths/expand-home-path.ts";
import { listCandidates } from "../../../src/workspace/target-paths/list-candidates.ts";
import { readReference } from "../../../src/workspace/target-paths/read-reference.ts";
import { validReference } from "../../../src/gateway/wire/message-parameters/validate-reference.ts";
import { pathReference } from "../../../src/sessions/native-interaction/references/path-reference.ts";
import { prepareInput } from "../../../src/sessions/native-interaction/input/prepare-input.ts";

test("resolveReference expands ~ and ~/ while keeping relative and absolute paths", () => {
  assert.deepEqual(resolveReference("/work/app", "/home/u", ""), { directory: "/work/app", fragment: "" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "src/App"), { directory: "/work/app/src", fragment: "app" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "/etc/Hos"), { directory: "/etc", fragment: "hos" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~"), { directory: "/home/u", fragment: "" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~/"), { directory: "/home/u", fragment: "" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~/Docs"), { directory: "/home/u", fragment: "docs" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~/sub/Bar"), { directory: "/home/u/sub", fragment: "bar" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~//foo"), { directory: "/home/u", fragment: "foo" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~/../etc"), { directory: "/home", fragment: "etc" });
  assert.deepEqual(resolveReference("/work/app", "/home/u", "~literal"), { directory: "/work/app", fragment: "~literal" });
  assert.deepEqual(resolveReference("/work/app", "/", "~/etc"), { directory: "/", fragment: "etc" });
  assert.throws(() => resolveReference("/work/app", "/home/u", "~/a\\b"), { code: "INVALID_REQUEST" });
});

test("validateHomePath and expandHomePath validate normalized tails and expand against home", () => {
  assert.equal(validateHomePath("/a/b.txt"), "/a/b.txt");
  assert.equal(validateHomePath("~"), "~");
  assert.equal(validateHomePath("~/"), "~/");
  assert.equal(validateHomePath("~/a/b.txt"), "~/a/b.txt");
  assert.equal(expandHomePath("~", "/home/u"), "/home/u");
  assert.equal(expandHomePath("~/", "/home/u"), "/home/u");
  assert.equal(expandHomePath("~/a/b.txt", "/home/u"), "/home/u/a/b.txt");
  assert.equal(expandHomePath("~/~", "/home/u"), "/home/u/~");
  assert.equal(expandHomePath("~/a.txt", "/"), "/a.txt");
  assert.equal(expandHomePath("/etc/hosts", "/home/u"), "/etc/hosts");
  for (const bad of ["", "rel/path", "~foo", "~/../x", "~/./x", "~/a//b", "~/a/", "~//a", "~/a\\b", "~/a\nb"]) {
    assert.throws(() => validateHomePath(bad), { code: "INVALID_REQUEST" });
    assert.throws(() => expandHomePath(bad, "/home/u"), { code: "INVALID_REQUEST" });
  }
});

test("listCandidates reuses single-level opendir/readdir without exec and expands ~", async () => {
  const methods = [];
  const info = (kind) => ({ kind, size: 10, mtimeSec: 100, mtimeNsec: 0 });
  const pages = [[
    { name: ".secret", info: info("file") },
    { name: "zeta.txt", info: info("file") },
    { name: "note.ipynb", info: info("file") },
    { name: "zdir", info: info("directory") },
    { name: "broken", info: info("symlink") },
    { name: "dirlink", info: info("symlink") },
  ]];
  const op = {
    home: "/home/u",
    requestOptions: {},
    options: { workspace: DEFAULT_WORKSPACE_OPTIONS, references: DEFAULT_REFERENCES_OPTIONS, targetConnection: DEFAULT_TARGET_CONNECTION_OPTIONS, uploadsRoot: "~/.uploads", environments: { acquire() { throw new Error("unused"); } } },
    connection: {
      async request(method, fields) {
        methods.push([method, fields]);
        if (method === "opendir") return { json: { handle: 7 }, session: "s1" };
        if (method === "readdir") return { json: { entries: pages[0], done: true }, session: "s1" };
        if (method === "lstat" && fields.path === "/home/u/broken") return { json: info("symlink"), session: "s1" };
        if (method === "realpath" && fields.path === "/home/u/broken") throw new RemoteError({ code: "ENOENT", message: "missing" });
        if (method === "lstat" && fields.path === "/home/u/dirlink") return { json: info("symlink"), session: "s1" };
        if (method === "realpath" && fields.path === "/home/u/dirlink") return { json: { path: "/home/u/zdir" }, session: "s1" };
        if (method === "lstat" && fields.path === "/home/u/zdir") return { json: info("directory"), session: "s1" };
        if (method === "close") return { json: {}, session: "s1" };
        throw new Error(`unexpected ${method} ${JSON.stringify(fields)}`);
      },
    },
  };
  const result = await listCandidates(op, { target: "local", sessionId: "s1", cwd: "/work" }, "~");
  assert.equal(result.truncated, false);
  assert.deepEqual(result.candidates.map(({ name, path, selectable, navigable }) => ({ name, path, selectable, navigable })), [
    { name: "dirlink", path: "/home/u/dirlink", selectable: false, navigable: true },
    { name: "zdir", path: "/home/u/zdir", selectable: false, navigable: true },
    { name: "broken", path: "/home/u/broken", selectable: false, navigable: false },
    { name: "note.ipynb", path: "/home/u/note.ipynb", selectable: true, navigable: false },
    { name: "zeta.txt", path: "/home/u/zeta.txt", selectable: true, navigable: false },
  ]);
  assert.equal(methods[0][0], "opendir");
  assert.equal(methods[0][1].path, "/home/u");
  assert.equal(methods.some(([m]) => m === "exec" || m === "listFiles"), false);
});

test("readReference and target-file reference validation accept absolute and ~/ paths", async () => {
  const bytes = Buffer.from("hello home\n", "utf8");
  let openedPath = null;
  const op = {
    home: "/home/u",
    requestOptions: {},
    options: { workspace: DEFAULT_WORKSPACE_OPTIONS, references: DEFAULT_REFERENCES_OPTIONS, targetConnection: DEFAULT_TARGET_CONNECTION_OPTIONS, uploadsRoot: "~/.uploads", environments: { acquire() { throw new Error("unused"); } } },
    connection: {
      async request(method, fields) {
        if (method === "open") {
          openedPath = fields.path;
          return { json: { handle: 3, info: { kind: "file", size: bytes.length, mtimeSec: 1, mtimeNsec: 0 } }, session: "s1" };
        }
        if (method === "pread") return { json: {}, payload: bytes.subarray(fields.offset, fields.offset + fields.length), session: "s1" };
        if (method === "close") return { json: {}, session: "s1" };
        throw new Error(`unexpected ${method}`);
      },
    },
  };
  const loaded = await readReference(op, "~/notes.txt");
  assert.equal(openedPath, "/home/u/notes.txt");
  assert.deepEqual(loaded, { path: "/home/u/notes.txt", type: "text/plain", content: "hello home\n" });

  const baseRef = { type: "target-file", source: "session-target", target: "local", sessionId: "s1" };
  assert.equal(validReference({ ...baseRef, path: "/home/u/notes.txt" }, DEFAULT_LIMITS_OPTIONS), true);
  assert.equal(validReference({ ...baseRef, path: "~/notes.txt" }, DEFAULT_LIMITS_OPTIONS), true);
  assert.equal(validReference({ ...baseRef, path: "relative.txt" }, DEFAULT_LIMITS_OPTIONS), false);
  assert.equal(validReference({ ...baseRef, path: "~/../etc/passwd" }, DEFAULT_LIMITS_OPTIONS), false);

  const target = {
    target: "local", sessionId: "s1", readOnly: false,
    readReference: (path) => readReference(op, path),
  };
  assert.equal(pathReference({ ...baseRef, path: "/home/u/notes.txt" }, target), "/home/u/notes.txt");
  assert.equal(pathReference({ ...baseRef, path: "~/notes.txt" }, target), "~/notes.txt");
  const prepared = await prepareInput(target, {
    sessionId: "s1", requestId: "r1", message: "check @~/notes.txt",
    references: [{ ...baseRef, path: "~/notes.txt" }],
  }, DEFAULT_LIMITS_OPTIONS, DEFAULT_REFERENCES_OPTIONS);
  assert.match(prepared.message, /path="\/home\/u\/notes\.txt"/);
  assert.match(prepared.message, /hello home/);
});
