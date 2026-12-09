import assert from "node:assert/strict";

export async function verifyMessageImageViewer(page, attachment) {
  const lightTheme = page.locator('html[data-mantine-color-scheme="light"]');
  await lightTheme.waitFor({ state: "attached" });
  const opener = attachment.locator("..");
  const url = page.url();
  const dialog = page.locator('#message-image-viewer.yarl__portal[role="dialog"][aria-modal="true"]');
  const stage = dialog.locator(".yarl__slide_current");
  const picture = stage.locator('img[alt="Target chart"]:not(.yarl__slide_image_loading)');
  const counter = dialog.locator(".yarl__counter");
  const zoomOut = dialog.getByRole("button", { name: "缩小" });
  await opener.click();
  await counter.filter({ hasText: /^1 \/ 3$/u }).waitFor();
  await stage.locator('.yarl__slide_description [data-image-source="attachment"]').waitFor();
  await page.keyboard.press("ArrowRight");
  await counter.filter({ hasText: /^2 \/ 3$/u }).waitFor();
  await stage.locator('.yarl__slide_description [data-image-source="markdown"]').waitFor();
  await verifyFloatingImage(dialog, picture, 1440, 900);
  const [popup] = await Promise.all([page.waitForEvent("popup"), dialog.locator('[data-action="open-original-image"]').click()]);
  await popup.waitForFunction(() => document.querySelector("img")?.naturalWidth === 400);
  await popup.close();
  await stage.hover();
  await dialog.getByRole("button", { name: "放大" }).and(page.locator(":enabled")).waitFor();
  assert.equal(await zoomOut.isDisabled(), true);
  await page.mouse.wheel(0, -380);
  await zoomOut.and(page.locator(":enabled")).waitFor();
  // Panning is bounded by the zoomed image, so zoom until it overflows the viewer.
  for (let step = 0; step < 4; step++) await page.mouse.wheel(0, -380);
  await page.waitForFunction(() => {
    const slide = document.querySelector("#message-image-viewer .yarl__slide_current");
    return slide.querySelector("img").getBoundingClientRect().height > slide.getBoundingClientRect().height;
  });
  const bounds = await picture.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 30, bounds.y + bounds.height / 2 + 20, { steps: 4 });
  await page.mouse.up();
  const moved = await picture.boundingBox();
  assert(Math.abs(moved.x - bounds.x) > 10 || Math.abs(moved.y - bounds.y) > 10, "a zoomed image follows the drag");

  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "detached" });
  await opener.and(page.locator(":focus")).waitFor();
  await page.waitForFunction(() => !history.state?.piOverlay);
  const markdownOpener = page.locator('#messages .pi-message-assistant img[alt="Target chart"]').locator("..");
  await markdownOpener.click();
  await counter.filter({ hasText: /^2 \/ 3$/u }).waitFor();
  if (process.env.PI_TEST_WEB_EVIDENCE) {
    await picture.evaluate((img) => img.decode());
    await page.screenshot({ path: `${process.env.PI_TEST_WEB_EVIDENCE}/lightbox-desktop.png`, animations: "disabled" });
  }
  await page.mouse.click(8, 8);
  await dialog.waitFor({ state: "detached" });
  await markdownOpener.and(page.locator(":focus")).waitFor();
  await page.waitForFunction(() => !history.state?.piOverlay);
  await page.setViewportSize({ width: 390, height: 844 });
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await markdownOpener.click();
  await verifyPhoneImage(dialog, picture, 390, 844);
  if (process.env.PI_TEST_WEB_EVIDENCE) {
    await page.screenshot({ path: `${process.env.PI_TEST_WEB_EVIDENCE}/lightbox-phone.png`, animations: "disabled" });
  }
  await gesture(touch, [[105, 420], [145, 420], [195, 420], [245, 420], [305, 420]]);
  await counter.filter({ hasText: /^1 \/ 3$/u }).waitFor();
  await gesture(touch, [[195, 300], [195, 340], [195, 400], [195, 470], [195, 540]]);
  await dialog.waitFor({ state: "detached" });
  await page.waitForFunction(() => !history.state?.piOverlay);
  await markdownOpener.click();
  await counter.filter({ hasText: /^2 \/ 3$/u }).waitFor();
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await touch.detach();
  await page.waitForFunction(() => history.state?.piOverlay === true);
  await page.evaluate(() => history.back());
  await dialog.waitFor({ state: "detached" });
  await markdownOpener.and(page.locator(":focus")).waitFor();
  assert.equal(page.url(), url, "back closes the image without navigating away from the session");
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function verifyFloatingImage(dialog, picture, width, height) {
  assert.deepEqual(await dialog.boundingBox(), { x: 0, y: 0, width, height });
  await dialog.locator(".yarl__carousel").evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await picture.evaluate((img) => img.decode());
  const { palette, controls } = await dialog.evaluate((element) => {
    const nodes = {
      mask: ".yarl__container",
      toolbar: ".yarl__toolbar",
      counter: ".yarl__counter",
      source: ".yarl__slide_current .yarl__slide_description_container",
      original: '[data-action="open-original-image"]',
      previous: ".yarl__navigation_prev",
      next: ".yarl__navigation_next",
      close: ".yarl__toolbar button:last-child",
    };
    const edges = (node) => {
      const { top, left, right, bottom } = node.getBoundingClientRect();
      return { top, left, right, bottom };
    };
    const pairs = Object.entries(nodes).map(([key, selector]) => [key, element.querySelector(selector)]);
    return {
      palette: Object.fromEntries(pairs.map(([key, node]) => [key, getComputedStyle(node).backgroundColor])),
      controls: Object.fromEntries(pairs.map(([key, node]) => [key, edges(node)])),
    };
  });
  const transparent = "rgba(0, 0, 0, 0)";
  assert.deepEqual(palette, { mask: "rgba(0, 0, 0, 0.72)", toolbar: transparent, counter: transparent, source: transparent,
    original: transparent, previous: transparent, next: transparent, close: transparent });
  const x = Math.max(8, (width - 1120) / 2);
  const y = Math.max(8, (height - 816) / 2);
  assert.deepEqual([controls.counter.left, controls.previous.left, controls.source.left], [x, x, x]);
  assert.deepEqual([controls.toolbar.right, controls.next.right, controls.source.right], [width - x, width - x, width - x]);
  assert.deepEqual([controls.counter.top, controls.toolbar.top, controls.source.bottom], [y, y, height - y]);

  const natural = await picture.evaluate((image) => ({ width: image.naturalWidth, height: image.naturalHeight }));
  const rect = await picture.boundingBox();
  assert(rect.x >= controls.previous.right - 1 && rect.y >= controls.toolbar.bottom - 1 &&
    rect.x + rect.width <= controls.next.left + 1 && rect.y + rect.height <= controls.source.top + 1,
  `image stays inside the floating controls: ${JSON.stringify({ rect, controls })}`);
  assert(Math.abs(rect.x * 2 + rect.width - width) <= 1 && Math.abs(rect.y * 2 + rect.height - height) <= 1, "the image is centred");
  assert(rect.width <= natural.width && rect.height <= natural.height, "contain never upscales the initial image");
}

async function verifyPhoneImage(dialog, picture, width, height) {
  assert.deepEqual(await dialog.boundingBox(), { x: 0, y: 0, width, height });
  await dialog.locator(".yarl__carousel").evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  await picture.evaluate((img) => img.decode());
  const toolbar = await dialog.locator(".yarl__toolbar").boundingBox();
  const source = await dialog.locator(".yarl__slide_current .yarl__slide_description_container").boundingBox();
  const rect = await picture.boundingBox();
  assert(rect.width >= width * 0.9, `a wide image fills the phone width: ${JSON.stringify(rect)}`);
  assert(rect.x >= 7 && rect.x + rect.width <= width - 7, "the image keeps the screen inset");
  assert(rect.y >= toolbar.y + toolbar.height - 1 && rect.y + rect.height <= source.y + 1, "the image stays between the toolbar and its source");
}

async function gesture(touch, frames) {
  const points = (frame) => Array.from({ length: frame.length / 2 }, (_, id) => ({ id, x: frame[id * 2], y: frame[id * 2 + 1] }));
  const [first, ...rest] = frames;
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: points(first) });
  for (const frame of rest) await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: points(frame) });
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}
