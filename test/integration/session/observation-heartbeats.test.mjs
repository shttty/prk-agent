import assert from "node:assert/strict";
import { test } from "node:test";
import { gatewayFixture } from "../../fixtures/gateway/assemble-gateway.mjs";

test("session and workbench SSE send named keepalives after their first snapshot", async (t) => {
  const fixture = await gatewayFixture(t, { web: true, config: { http: { heartbeatMs: 100 } } });
  await fixture.stageArtifacts();
  const session = await fixture.create();
  await Promise.all([
    verifyFrames(`${fixture.url}/api/sessions/events`),
    verifyFrames(`${fixture.url}/api/sessions/${encodeURIComponent(session)}/events`),
  ]);
});

async function verifyFrames(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
  assert.equal(response.status, 200, url);
  assert.match(response.headers.get("content-type") ?? "", /^text\/event-stream/u);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  try {
    let text = "";
    while (text.split("\n\n").length < 4) {
      const { value, done } = await reader.read();
      assert.equal(done, false, `stream ended before two keepalive frames: ${url}`);
      text += value;
    }
    const [snapshot, first, second] = text.split("\n\n");
    assert.match(snapshot, /^event: snapshot\ndata: /u);
    assert.equal(first, "event: keepalive\ndata: {}");
    assert.equal(second, "event: keepalive\ndata: {}");
  } finally {
    await reader.cancel();
  }
}
