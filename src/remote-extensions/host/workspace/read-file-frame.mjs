export async function readFileFrame(stream, label) {
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let line = "";
  try {
    for await (const chunk of stream) line += decoder.decode(chunk, { stream: true });
    line += decoder.decode();
  } finally {
    stream.destroy();
  }
  if (!line || line.indexOf("\n") !== line.length - 1) throw new Error(`Incomplete ${label}`);
  try { return JSON.parse(line); }
  catch { throw new TypeError(`Invalid ${label}`); }
}
