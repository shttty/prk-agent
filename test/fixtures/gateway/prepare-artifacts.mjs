import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { constants, createReadStream, existsSync } from "node:fs";
import { access, cp, readFile, realpath, rename } from "node:fs/promises";
import { delimiter, isAbsolute, join } from "node:path";
import { promisify } from "node:util";
import { ArtifactStore } from "../../../src/artifacts/store/assemble-store.ts";
import { nativePlatform } from "../../../src/remote-extensions/bundle/artifacts/detect-artifact-platform.ts";
import { buildNativeToolHost } from "../../../src/remote-extensions/bundle/build-native-tool-host.ts";
import { prepareTransfer } from "../../../src/remote-extensions/deployment/prepare-transfer.ts";

const run = promisify(execFile);

// Only executable files, never shell aliases or the production PRK artifact store.
export async function findFixtureExecutable(name) {
  const candidates = (process.env.PATH ?? "").split(delimiter).filter(isAbsolute).map((directory) => join(directory, name));
  for (const candidate of candidates) {
    const file = await realpath(candidate).catch(() => undefined);
    if (!file) continue;
    if (await access(file, constants.X_OK).then(() => true, () => false)) return file;
  }
  throw new Error(`A real ${name} executable is required on PATH; this fixture never downloads binaries.`);
}

export async function prepareArtifacts(home) {
  assert(isAbsolute(home));
  const platform = nativePlatform();
  const store = new ArtifactStore(join(home, "assets"));
  const scratch = process.env.PRK_TEST_SCRATCH;
  // A failed cold deployment may already have published the host. Only add the missing tools there.
  if (!scratch || existsSync(store.directory)) return uploadTools(store, platform);

  const template = join(scratch, "gateway-assets");
  if (!existsSync(template)) {
    await uploadTools(store, platform, true);
    await buildNativeToolHost({ store, platform });
    // Concurrent first workers build privately. Only a complete, nonempty store can win the rename.
    try { await rename(store.directory, template); }
    catch (error) {
      if (error.code === "ENOTEMPTY" || error.code === "EEXIST") return;
      throw error;
    }
    console.log(`[${new Date().toISOString()}] Prepared Gateway test artifacts in ${template}`);
  }
  await cp(template, store.directory, { recursive: true, mode: constants.COPYFILE_FICLONE });
}

async function uploadTools(store, platform, precompress = false) {
  for (const name of ["rg", "fd", "bun"]) {
    const file = await findFixtureExecutable(name);
    const bytes = await readFile(file);
    assert.equal(bytes.subarray(0, 4).toString("hex"), "7f454c46", `${name} must be a real ELF binary, not a fixture script`);
    const versionOutput = (await run(file, ["--version"], { timeout: 5000, maxBuffer: 64 * 1024 })).stdout;
    const version = (name === "bun" ? /^(\d+\.\d+\.\d+[^\s]*)/m : /^(?:ripgrep|fd)\s+(\d+\.\d+\.\d+[^\s]*)/m).exec(versionOutput)?.[1];
    assert(version, `Cannot identify real ${name}: ${versionOutput}`);
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const manifest = await store.upload(name, version, platform, createReadStream(file), sha256);
    if (precompress) await prepareTransfer(store.directory, manifest.tools[name].versions[version].platforms[platform]);
  }
}
