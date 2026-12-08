import assert from "node:assert/strict";
import { test } from "node:test";
import { gatewayFixture, text } from "../../fixtures/gateway/assemble-gateway.mjs";

const checks = String.raw`import os
from pathlib import Path

base = 1700000000

def make(path, size, modified):
    path.write_bytes(b"x" * size)
    os.utime(path, (modified, modified))

def paths(result):
    return [entry["path"] for entry in result["entries"]]

root = Path("find-files[fixture]")
with raw_io():
    root.mkdir()
    (root / ".ignore").write_text("ignored.txt\nignored-dir/\n")
    (root / ".fdignore").write_text("ignored-by-fd\n")
    for name in ("a", "a/empty", ".git", ".hidden-dir", "ignored-dir"):
        (root / name).mkdir()
    for name, size, age in [
        ("00-old.txt", 1, 0), ("a/twin.txt", 9, 10.75), ("a+.txt", 9, 10.75),
        ("m-boundary.txt", 5, 10), ("z-new.txt", 2, 20), (".hidden.txt", 3, 30),
        ("ignored.txt", 4, 40), (".git/internal.txt", 4, 50), ("ignored-by-fd", 1, 0),
    ]:
        make(root / name, size, base + age)
    os.utime(root / "a", (base - 1, base - 1))
    link = root / "linked-dir"
    link.symlink_to("a", target_is_directory=True)
    os.utime(link, (base + 5, base + 5), follow_symlinks=False)

# Path-component order is deterministic; fd defaults honor hidden and ignored paths.
default = find("*.txt", root)
assert paths(default) == ["00-old.txt", "a/twin.txt", "a+.txt", "m-boundary.txt", "z-new.txt"]
assert default["entries"][-1] == {"path": "z-new.txt", "kind": "file", "size": 2, "mtime": base + 20}
assert paths(find("*.txt", root, reverse=True)) == paths(default)[::-1]
assert paths(find("a/**/*.txt", root)) == ["a/twin.txt"]
assert paths(find("*.txt", root, max_depth=1)) == ["00-old.txt", "a+.txt", "m-boundary.txt", "z-new.txt"]
assert "ignored-by-fd" not in paths(find("*", root))
assert paths(find("linked-dir", root, modified_after=base)) == ["linked-dir"]
assert find("empty", root)["entries"] == []
assert paths(find("*.txt", root, hidden=True, gitignore=False, sort="mtime", limit=2)) == ["ignored.txt", ".hidden.txt"]

# Strict boundary and both numeric rankings, with deterministic ties and exact truncation.
assert paths(find("*.txt", root, modified_after=base + 10)) == ["a/twin.txt", "a+.txt", "z-new.txt"]
assert paths(find("*.txt", root, modified_after=base + 10.75)) == ["z-new.txt"]
assert find("*.txt", root, modified_after=base + 20)["entries"] == []
ranked = find("*.txt", root, modified_after=base + 10, sort="mtime", limit=3)
assert paths(ranked) == ["z-new.txt", "a/twin.txt", "a+.txt"] and not ranked["truncated"]
limited = find("*.txt", root, modified_after=base + 10, sort="mtime", limit=2)
assert paths(limited) == ["z-new.txt", "a/twin.txt"] and limited["truncated"] and limited["limit_reached"]
by_size = find("*.txt", root, sort="size")
assert paths(by_size) == ["a/twin.txt", "a+.txt", "m-boundary.txt", "z-new.txt", "00-old.txt"]
assert paths(find("*.txt", root, sort="size", reverse=True)) == paths(by_size)[::-1]

# The directory mode returns empty directories, but never follows directory symlinks.
fd_listing = find("*", root, include_dirs=True)
assert paths(fd_listing) == ["00-old.txt", "a", "a/empty", "a/twin.txt", "a+.txt", "linked-dir", "m-boundary.txt", "z-new.txt"]
assert paths(find("a/*", root, include_dirs=True)) == ["a/empty", "a/twin.txt"]
assert find("A/*", root, include_dirs=True)["entries"] == []
listing = find("*", root, hidden=True, gitignore=False, include_dirs=True, max_depth=1)
assert paths(listing) == [".fdignore", ".hidden-dir", ".hidden.txt", ".ignore", "00-old.txt", "a", "a+.txt",
                          "ignored-by-fd", "ignored-dir", "ignored.txt", "linked-dir", "m-boundary.txt", "z-new.txt"]
by_path = {entry["path"]: entry for entry in listing["entries"]}
assert by_path["a"] == {"path": "a", "kind": "dir", "size": (root / "a").stat().st_size, "mtime": base - 1}
assert by_path["linked-dir"] == {"path": "linked-dir", "kind": "symlink", "size": 1, "mtime": base + 5}

wide = Path("wide-listing")
wide.mkdir()
for i in range(230):
    (wide / (f"{i:03d}-" + "界" * 72)).touch()
page = find("*", wide, limit=250)
assert page["truncated"] and page["output_limited"] and not page["limit_reached"]
assert len(str(page).encode("utf-8")) <= 50 * 1024

print("FILE_DISCOVERY_OK")
find("*.txt", root, modified_after=base + 10, sort="mtime", limit=1)`;

test("kernel find returns fd-matched, filtered, sorted target metadata", async (t) => {
  const f = await gatewayFixture(t);
  await f.stageArtifacts();
  const id = await f.create();
  const receipt = await f.send(id, `TOOL ${JSON.stringify({ name: "kernel_code", args: { code: checks } })}`);
  assert.equal((await f.complete(id, receipt)).status, "completed");
  const result = text(f.state(id).messages.findLast((message) => message.role === "toolResult"));
  assert.match(result, /^FILE_DISCOVERY_OK$/m, result);
  assert.match(result, /^file\s+2 B\s+mtime=1700000020\.0\s+'z-new\.txt'$/m, result);
  assert.match(result, /\[truncated: entry limit reached;/, result);
});
