// @ts-check
// EP-30.04 CP-18 and CP-19: the stored video plays its scenes in order and cuts without an in-between frame,
// driven by the real motion runtime in a real browser (skipped without Chrome or Edge).
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { saveVideoScenes } = require("../ui/server/services/video-scenes-store.service");
const { buildMotionBlock } = require("../ui/server/services/motion-render.service");
const { sampleScenes } = require("./helpers/video-scenes-sample");

const fixture = createProjectFixture();
fixture.activate();
test.after(() => fixture.cleanup());

let launchBrowser = null;
try { ({ launchBrowser } = require("../tools/atelier-pilot/lib/browser")); } catch { /* no launcher: skip */ }

/** Opens the stored screen with its timeline and runtime, as the sandbox and the export do. @param {any} browser */
async function openVideo(browser, id) {
  const doc = sampleScenes();
  saveVideoScenes(fixture.dir, id, doc, { rev: null });
  const screen = path.join(fixture.dir, "design", "prototypes", id, "screens", "video.html");
  const html = require("node:fs").readFileSync(screen, "utf8");
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await page.setContent(`<!doctype html><body style="margin:0">${html}${buildMotionBlock(screen, "n")}</body>`, { waitUntil: "load" });
  await page.evaluate(() => Promise.race([window.__harnessMotion.ready, new Promise((r) => setTimeout(r, 6000))]));
  return { page, doc };
}

/** @param {any} page @returns {Promise<{ visible: number[], bg: string }>} indexes of scenes with opacity 1, and the colour of the first visible */
const sample = (page) => page.evaluate(() => {
  const scenes = [...document.querySelectorAll("[data-pid]")].filter((el) => /^sc\d+$/.test(/** @type {string} */ (el.getAttribute("data-pid"))));
  const ops = scenes.map((el) => Number(getComputedStyle(el).opacity));
  const visible = ops.flatMap((o, i) => (o === 1 ? [i] : []));
  if (ops.some((o) => o !== 0 && o !== 1)) throw new Error(`in-between opacity: ${ops.join(",")}`);
  return { visible, bg: visible.length ? getComputedStyle(scenes[visible[0]]).backgroundColor : "" };
});

test("CP-18: the player shows the scenes in order, one at a time", async (t) => {
  if (!launchBrowser) return t.skip("browser launcher not available");
  /** @type {any} */ let session;
  try { session = await launchBrowser(); } catch (e) { return t.skip(`no browser: ${String(/** @type {Error} */ (e).message).split("\n")[0]}`); }
  try {
    const { page, doc } = await openVideo(session.browser, "video-play-a");
    let start = 0;
    for (const [i, scene] of /** @type {any} */ (doc).scenes.entries()) {
      await page.evaluate((ms) => window.__harnessMotion.seek(ms), start + Math.floor(scene.dur / 2));
      assert.deepEqual((await sample(page)).visible, [i], `at the middle of scene ${i}`);
      start += scene.dur;
    }
    assert.equal(start, await page.evaluate(() => window.__harnessMotion.duration()));
  } finally { await session.browser.close(); }
});

test("CP-19: at a scene change the frame before and the frame after have different backgrounds and nothing in between", async (t) => {
  if (!launchBrowser) return t.skip("browser launcher not available");
  /** @type {any} */ let session;
  try { session = await launchBrowser(); } catch (e) { return t.skip(`no browser: ${String(/** @type {Error} */ (e).message).split("\n")[0]}`); }
  try {
    const { page } = await openVideo(session.browser, "video-play-b");
    const seen = [];
    for (let ms = 7994; ms <= 8006; ms += 1) {
      await page.evaluate((v) => window.__harnessMotion.seek(v), ms);
      seen.push({ ms, ...(await sample(page)) });
    }
    assert.ok(seen.every((s) => s.visible.length === 1), `exactly one scene at every sample: ${JSON.stringify(seen.filter((s) => s.visible.length !== 1))}`);
    const before = seen.find((s) => s.ms === 7999);
    const after = seen.find((s) => s.ms === 8000);
    assert.deepEqual([before?.visible[0], after?.visible[0]], [1, 2]);
    assert.notEqual(before?.bg, after?.bg);
  } finally { await session.browser.close(); }
});
