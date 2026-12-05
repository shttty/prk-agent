import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const extensionRoot = fileURLToPath(new URL("../../../browser-extension/", import.meta.url));

export async function buildExtensionZip(): Promise<Buffer> {
  const paths = (await extensionFiles()).sort();
  const entries: Buffer[] = [];
  const directory: Buffer[] = [];
  let offset = 0;
  let directorySize = 0;

  for (const path of paths) {
    const name = Buffer.from(`prk-browser-bridge/${path}`);
    const data = await readFile(join(extensionRoot, path));
    const compressed = deflateRawSync(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // DEFLATE
    local.writeUInt16LE(0x0021, 12); // Fixed DOS date: 1980-01-01
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4); // Version required through extra field length are identical.
    central.writeUInt32LE(offset, 42);

    entries.push(local, name, compressed);
    directory.push(central, name);
    offset += local.length + name.length + compressed.length;
    directorySize += central.length + name.length;
  }

  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(paths.length, 8);
  end.writeUInt16LE(paths.length, 10);
  end.writeUInt32LE(directorySize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...entries, ...directory, end]);
}

async function extensionFiles(prefix = ""): Promise<string[]> {
  const files: string[] = [];
  for (const entry of await readdir(join(extensionRoot, prefix), { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await extensionFiles(path + "/"));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}
