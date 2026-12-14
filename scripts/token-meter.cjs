const { countTokens, encodingForModel } = require("utok-node");
const unknownModels = new Set();

function encoding(id, provider) {
  const key = `${provider}/${id}`;
  if (unknownModels.has(key)) return undefined;
  try {
    return encodingForModel(id, provider);
  } catch (error) {
    if (!(error instanceof RangeError) || !error.message.startsWith("No encoding for ")) throw error;
    unknownModels.add(key);
    console.warn(`[${new Date().toISOString()}] Unknown encoding for ${key}; estimating tokens with UTF-8 bytes / 3.5`);
  }
}

// Pi adds image units (4800) and rounds the whole message in units of four.
function textUnits(text, model) {
  const codec = encoding(model.id, model.provider);
  return 4 * (codec ? countTokens(text, codec) : Buffer.byteLength(text, "utf8") / 3.5);
}

function sameEncoding(message, model) {
  if (message.model === model.id && message.provider === model.provider) return true;
  const previous = encoding(message.model, message.provider);
  return previous !== undefined && previous === encoding(model.id, model.provider);
}

module.exports = { textUnits, sameEncoding };
