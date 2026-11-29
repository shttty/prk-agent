import assert from "node:assert/strict";

export async function verifyMessageImageViewer(page, attachment) {
  await page.locator('html[data-mantine-color-scheme="light"]').waitFor({ state: "attached" });
  const opener = attachment.locator("..");
  const dialog = page.locator('#message-image-viewer[role="dialog"][aria-modal="true"]');
  await opener.click();
  await dialog.locator('[data-image-index="1"][data-image-total="3"]').waitFor();
  await dialog.locator('[data-image-source="attachment"]').waitFor();
  await page.keyboard.press("ArrowRight");
  await dialog.locator('[data-image-index="2"][data-image-total="3"]').waitFor();
  await dialog.locator('[data-image-source="markdown"]').waitFor();
  const stage = dialog.locator(".yarl__slide_current");
  const picture = dialog.locator('img[alt="Target chart"]');
  await picture.waitFor();
  assert.equal(await dialog.getAttribute("data-full-screen"), null);
  const desktop = await dialog.boundingBox();
  assert(desktop.x > 0 && desktop.y > 0 && desktop.width < 1440 && desktop.height < 900, "desktop lightbox leaves a mask around the dialog");
  const [popup] = await Promise.all([page.waitForEvent("popup"), dialog.locator('[data-action="open-original-image"]').click()]);
  await popup.waitForFunction(() => document.querySelector("img")?.naturalWidth === 400);
  await popup.close();
  await stage.hover();
  await page.mouse.wheel(0, -380);
  await dialog.locator('[data-zoom]:not([data-zoom="1"])').waitFor();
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
  const markdownOpener = page.locator('#messages .pi-message-assistant img[alt="Target chart"]').locator("..");
  await markdownOpener.click();
  await dialog.locator('[data-image-index="2"][data-image-total="3"]').waitFor();
  if (process.env.PI_TEST_WEB_EVIDENCE) {
    await stage.locator('img[alt="Target chart"]:not(.yarl__slide_image_loading)').waitFor();
    await page.screenshot({ path: `${process.env.PI_TEST_WEB_EVIDENCE}/lightbox-desktop.png`, animations: "disabled" });
  }
  await page.locator('[data-action="dismiss-image-viewer"]').click({ position: { x: 8, y: 8 } });
  await dialog.waitFor({ state: "detached" });
  await markdownOpener.and(page.locator(":focus")).waitFor();
  const url = page.url();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.locator('html[data-mantine-color-scheme="dark"]').waitFor({ state: "attached" });
  await markdownOpener.click();
  const mobile = dialog.and(page.locator('[data-full-screen="true"]'));
  await mobile.waitFor();
  await mobile.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  assert.deepEqual(await mobile.boundingBox(), { x: 0, y: 0, width: 390, height: 844 });
  await picture.waitFor();
  await stage.locator('img[alt="Target chart"]:not(.yarl__slide_image_loading)').waitFor();
  if (process.env.PI_TEST_WEB_EVIDENCE) await page.screenshot({ path: `${process.env.PI_TEST_WEB_EVIDENCE}/lightbox-phone.png`, animations: "disabled" });
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 2 });
  await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 105, y: 420 }] });
  for (const x of [145, 195, 245, 305]) {
    await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: 420 }] });
  }
  await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await dialog.locator('[data-image-index="1"]').waitFor();
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await touch.detach();
  await page.waitForFunction(() => history.state?.piOverlay === true);
  await page.evaluate(() => history.back());
  await dialog.waitFor({ state: "detached" });
  await markdownOpener.and(page.locator(":focus")).waitFor();
  assert.equal(page.url(), url, "back closes the image without navigating away from the session");
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
}
