import type { IncomingMessage, ServerResponse } from "node:http";
import { Type, type Static } from "typebox";
import { Value } from "typebox/value";
import type { RequestContext } from "../listener/listener-state.ts";
import { HttpError } from "../request/create-error.ts";
import { readJsonBody } from "../request/read-json-body.ts";
import { responseJson } from "../responses/write-json.ts";
import { REPLAY_BODY_BYTES } from "./replay-limits.ts";

export const REPLAY_PATH = "/api/ui/replays";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const id = Type.String({ pattern: uuid.source, maxLength: 36 });
const time = Type.Number({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER });
const batch = Type.Object({
  chainId: id, pageId: id, seq: Type.Integer({ minimum: 0, maximum: Number.MAX_SAFE_INTEGER }),
  start: time, end: time, marks: Type.Array(time),
  version: Type.String({ minLength: 1, maxLength: 96 }), payload: Type.String(),
}, { additionalProperties: false });
export type ReplayBatch = Omit<Static<typeof batch>, "payload"> & { payload: Buffer };
export type UiReplayChain = Omit<ReplayBatch, "payload" | "seq"> & { bytes: number; lastSeq: number };

export async function handleReplayRequest({ http, replays }: RequestContext, request: IncomingMessage, response: ServerResponse, url: URL) {
  if (request.method === "POST" && url.pathname === REPLAY_PATH) {
    const body = await readJsonBody({ ...http, bodyBytes: Math.min(http.bodyBytes, REPLAY_BODY_BYTES) }, request);
    if (!Value.Check(batch, body) || body.start > body.end || body.marks.some(t => t < body.start || t > body.end)) {
      throw new HttpError(400, "Invalid replay batch.");
    }
    // The recorder and player own rrweb encoding. Keep decompression off the Gateway thread.
    const payload = Buffer.from(body.payload, "base64");
    if (payload.length < 20 || payload[0] !== 31 || payload[1] !== 139 || payload[2] !== 8 || payload.toString("base64") !== body.payload) {
      throw new HttpError(400, "Expected a base64 gzip payload.");
    }
    replays.append({ ...body, payload });
    return responseJson(http, response, 200, { chainId: body.chainId, seq: body.seq });
  }
  if (request.method !== "GET") throw new HttpError(405, "Request method is not supported.");
  const query = url.searchParams;
  if (url.pathname === REPLAY_PATH) {
    const pageId = query.get("pageId");
    const from = query.has("from") ? integer(query.get("from")) : 0;
    const to = query.has("to") ? integer(query.get("to")) : Number.MAX_SAFE_INTEGER;
    if (from > to || (pageId !== null && !uuid.test(pageId)) || (query.has("marked") && query.get("marked") !== "1")
      || [...query.keys()].some(key => !["from", "to", "pageId", "marked"].includes(key) || query.getAll(key).length !== 1)) {
      throw new HttpError(400, "Invalid replay filters.");
    }
    const chains = replays.list(from, to, pageId, query.has("marked"));
    return responseJson(http, response, 200, { chains });
  }
  const chainId = url.pathname.slice(REPLAY_PATH.length + 1);
  if (!uuid.test(chainId) || query.size !== 1) throw new HttpError(400, "Invalid replay batch query.");
  const seq = integer(query.get("seq"));
  const payload = replays.read(chainId, seq);
  if (!payload) throw new HttpError(404, "Replay batch not found.");
  responseJson(http, response, 200, { chainId, seq, payload: payload.toString("base64") });
}

function integer(value: string | null): number {
  if (!value || !/^\d+$/.test(value) || !Number.isSafeInteger(Number(value))) throw new HttpError(400, "Expected a nonnegative integer.");
  return Number(value);
}
