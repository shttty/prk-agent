import { formatWithOptions, types } from "node:util";

function outputFor(owner) {
  let imageId = 0;
  let shapeBudget = 8192;
  function stream(stream, text, shape) {
    // JSON escapes can take six bytes per UTF-16 unit. Split before encoding.
    const size = Math.floor((maxFrameBytes - 512) / 6);
    if (owner.active && shape && text.length <= size) {
      const bytes = Buffer.byteLength(JSON.stringify(shape));
      if (bytes <= Math.min(shapeBudget, maxFrameBytes - 512 - text.length * 6)) {
        shapeBudget -= bytes;
        owner.emit({ kind: "stream", stream, text, shape });
        return;
      }
    }
    for (let offset = 0; owner.active && offset < text.length; offset += size) {
      owner.emit({ kind: "stream", stream, text: text.slice(offset, offset + size) });
    }
  }
  function log(streamName, args) {
    if (!owner.active) return;
    const shape = streamName === "result" && shapeBudget ? plainShape(args[0]) : undefined;
    stream(streamName, formatWithOptions({ colors: false, maxStringLength: 32768 }, ...args) + "\n", shape);
  }
  const stdout = (...args) => log("stdout", args);
  const stderr = (...args) => log("stderr", args);
  const console = Object.freeze({ log: stdout, info: stdout, debug: stdout, dir: stdout, warn: stderr, error: stderr });
  function display(value) {
    if (!owner.active) return;
    if (value?.data instanceof Uint8Array && /^image\/(png|jpeg|gif|webp|bmp)$/u.test(value.mimeType)) {
      const id = ++imageId;
      const bytes = Buffer.from(value.data.buffer, value.data.byteOffset, value.data.byteLength);
      if (id > maxImages || !bytes.length || bytes.length > maxImageBytes) {
        owner.emit({ kind: "image_omitted" });
        return;
      }
      const size = Math.max(3, blockBytes - blockBytes % 3);
      for (let offset = 0; offset < bytes.length; offset += size) {
        owner.emit({ kind: "image", imageId: id, mimeType: value.mimeType,
          data: bytes.subarray(offset, offset + size).toString("base64"), final: offset + size >= bytes.length });
      }
    } else log("result", [value]);
  }
  return { console, display, stream };
}

// Stay inside inspect's default depth and array window. Never call an accessor or a custom inspector.
function plainShape(value) {
  if (!value || typeof value !== "object") return;
  let left = 128, chars = 4096;
  function plain(item, depth) {
    if (--left < 0) return false;
    if (item === null || typeof item === "boolean") return true;
    if (typeof item === "number") return Number.isFinite(item) && !Object.is(item, -0);
    if (typeof item === "string") return (chars -= item.length) >= 0;
    if (typeof item !== "object" || depth > 2 || types.isProxy(item)) return false;
    const array = Array.isArray(item);
    if (Object.getPrototypeOf(item) !== (array ? Array.prototype : Object.prototype)) return false;
    if (array && item.length > 100) return false;
    const keys = Reflect.ownKeys(item);
    if (keys.length > left + 1 || (array && keys.length !== item.length + 1) || keys.some(key => typeof key === "symbol")) return false;
    return keys.every((key, index) => {
      if (array && key === "length") return true;
      if ((array && key !== String(index)) || (chars -= key.length) < 0) return false;
      const field = Object.getOwnPropertyDescriptor(item, key);
      return field.enumerable && Object.hasOwn(field, "value") && plain(field.value, depth + 1);
    });
  }
  if (plain(value, 0)) return { kind: "value", value };
}
