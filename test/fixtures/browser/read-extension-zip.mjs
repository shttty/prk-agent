import assert from "node:assert/strict";
import { crc32, inflateRawSync } from "node:zlib";

export function readExtensionZip(archive) {
  const end = archive.length - 22;
  assert.equal(archive.readUInt32LE(end), 0x06054b50);
  const count = archive.readUInt16LE(end + 10);
  const centralSize = archive.readUInt32LE(end + 12);
  const centralStart = archive.readUInt32LE(end + 16);
  assert.equal(centralStart + centralSize, end);

  const files = new Map();
  let central = centralStart;
  let localEnd = 0;
  for (let i = 0; i < count; i++) {
    assert.equal(archive.readUInt32LE(central), 0x02014b50);
    const local = archive.readUInt32LE(central + 42);
    assert.equal(local, localEnd);
    assert.equal(archive.readUInt32LE(local), 0x04034b50);
    assert.equal(archive.readUInt16LE(local + 8), 8);
    assert.equal(archive.readUInt16LE(central + 10), 8);

    const nameLength = archive.readUInt16LE(central + 28);
    const name = archive.toString("utf8", central + 46, central + 46 + nameLength);
    assert.equal(archive.readUInt16LE(local + 26), nameLength);
    assert.equal(archive.toString("utf8", local + 30, local + 30 + nameLength), name);
    assert(!files.has(name), `Duplicate archive entry: ${name}`);

    const compressedLength = archive.readUInt32LE(central + 20);
    assert.equal(archive.readUInt32LE(local + 18), compressedLength);
    const dataStart = local + 30 + nameLength + archive.readUInt16LE(local + 28);
    localEnd = dataStart + compressedLength;
    const data = inflateRawSync(archive.subarray(dataStart, localEnd));
    assert.equal(data.length, archive.readUInt32LE(central + 24));
    assert.equal(data.length, archive.readUInt32LE(local + 22));
    assert.equal(crc32(data), archive.readUInt32LE(central + 16));
    assert.equal(crc32(data), archive.readUInt32LE(local + 14));
    files.set(name, data);
    central += 46 + nameLength + archive.readUInt16LE(central + 30) + archive.readUInt16LE(central + 32);
  }
  assert.equal(localEnd, centralStart);
  assert.equal(central, end);
  return files;
}
