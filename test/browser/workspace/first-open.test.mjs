import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import test from "node:test";
import { browserFixture } from "../../fixtures/browser/open-workbench.mjs";

const chunks = /\/(WorkspacePane|TerminalDockPanel)\.tsx(\?|$)/;

/** Taps the closed workspace's toggle and samples every frame until 20 after the pane first shows: whether a toggle or
 * the pane is on screen, and whether the pane is moving. The first sample is taken before React renders the tap. */
const tapAndSample = (page) => page.evaluate(() => new Promise((done) => {
  const frames = [];
  const shown = (node) => Boolean(node && node.offsetWidth > 0);
  const sample = () => {
    const pane = document.querySelector("#workspace-pane");
    frames.push({ toggle: shown(document.querySelector("#toggle-workspace")), pane: shown(pane), moving: shown(pane) && pane.getAnimations().length > 0 });
    const first = frames.findIndex((frame) => frame.pane);
    if ((first < 0 || frames.length < first + 20) && frames.length < 600) requestAnimationFrame(sample); else done(frames);
  };
  document.querySelector('#toggle-workspace[aria-expanded="false"]').click();
  sample();
}));

const slidesInOnArrival = (frames) => frames.slice(frames.findIndex((frame) => frame.pane)).slice(0, 3).some((frame) => frame.moving);

test("phone: the workspace's first open slides in at once, like every later open", async (t) => {
  const f = await browserFixture(t, { phone: true });
  const id = await f.create();
  // Slow chunk delivery (a phone on a remote link): each workspace or terminal module takes this long to arrive.
  let delay = 3000;
  const loaded = new Set();
  let lastScript = 0;
  await f.page.route(chunks, async (route) => {
    await sleep(delay);
    await route.continue();
  });
  f.page.on("requestfinished", (request) => {
    const name = chunks.exec(request.url())?.[1];
    if (name) loaded.add(name);
    if (request.resourceType() === "script") lastScript = Date.now();
  });
  await f.open(id);
  await f.page.locator('#toggle-workspace[aria-expanded="false"]').waitFor();
  // Time for the page to fetch what the first open needs, both chunks and then their imports (not asserted: the tap
  // below is what matters).
  const settled = () => loaded.size === 2 && Date.now() - lastScript > 1000;
  for (let waited = 0; !settled() && waited < 2 * delay + 4000; waited += 100) await sleep(100);
  const first = await tapAndSample(f.page);
  assert(first.every((frame) => frame.toggle || frame.pane), `a toggle or the pane must be on screen in every frame: ${JSON.stringify(first)}`);
  assert(first[1].pane && slidesInOnArrival(first), `the pane must be on the first frame after the tap and sliding in: ${JSON.stringify(first)}`);
  await f.page.locator('.pi-term .pi-term-view[data-status="connected"]').waitFor({ timeout: 1500 });
  await f.page.locator("#workspace-pane #toggle-workspace").click();
  await f.page.locator("#workspace-pane").waitFor({ state: "hidden" });
  await f.page.waitForTimeout(400);
  assert(slidesInOnArrival(await tapAndSample(f.page)), "a later open slides in");
  // Tapped before the code arrived: the pane slides in once it can render (the page re-rendering meanwhile does not
  // cancel the wait).
  await f.page.locator("#workspace-pane #toggle-workspace").click();
  await f.page.locator("#workspace-pane").waitFor({ state: "hidden" });
  delay = 500;
  await f.page.reload();
  await f.page.locator('#toggle-workspace[aria-expanded="false"]').waitFor();
  const early = await tapAndSample(f.page);
  assert(!early[1].pane && slidesInOnArrival(early), `a pane that arrives late still slides in: ${JSON.stringify(early)}`);
});
