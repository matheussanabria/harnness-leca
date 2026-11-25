// EP-26.11: named formats (Post, Reels, TikTok, Thumbnail, Video) with their resolutions, plus a real export of a
// thumbnail and a reel checked by the PNG header. The browser part is skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const load = (file) => import(pathToFileURL(path.join(__dirname, "../ui/web/src/features/carousel", file)).href);

test("CP-01: every destination has a name, a format and the expected export size", async () => {
  const { DESTINATIONS, exportSize } = await load("templates.ts");
  const sizes = Object.fromEntries(
    DESTINATIONS.map((d) => [d.id, [exportSize({ formato: d.formato, destino: d.id }, 1), exportSize({ formato: d.formato, destino: d.id }, 2)]]),
  );
  assert.deepEqual(Object.keys(sizes), ["post", "retrato", "quadrado", "reels", "tiktok", "thumbnail", "video"]);
  assert.deepEqual(sizes.post, [{ w: 1080, h: 1350 }, { w: 2160, h: 2700 }]);
  assert.deepEqual(sizes.reels[0], { w: 1080, h: 1920 });
  assert.deepEqual(sizes.tiktok[0], { w: 1080, h: 1920 });
  assert.deepEqual(sizes.thumbnail, [{ w: 1280, h: 720 }, { w: 2560, h: 1440 }]);
  assert.deepEqual(sizes.video[0], { w: 1920, h: 1080 });
});

test("CP-02: the destination is kept only when it matches the format; old documents keep their format", async () => {
  const { normalize } = await load("normalize.ts");
  const { setDestination } = await load("commands.ts");
  const { destinationOf } = await load("templates.ts");
  const old = normalize({ meta: { formato: "4:5" }, slides: [{ titulo: "A" }] });
  assert.deepEqual([old.meta.formato, old.meta.destino, destinationOf(old.meta).id], ["4:5", undefined, "post"]);
  const wrong = normalize({ meta: { formato: "1:1", destino: "thumbnail" }, slides: [{ titulo: "A" }] });
  assert.equal(wrong.meta.destino, undefined);
  const tiktok = setDestination(old, "tiktok");
  assert.deepEqual([tiktok.meta.formato, tiktok.meta.destino], ["9:16", "tiktok"]);
  assert.equal(normalize(JSON.parse(JSON.stringify(tiktok))).meta.destino, "tiktok");
  assert.equal(setDestination(old, "nope"), old);
});

test("CP-03: only the new formats add a class, and the wide one is drawn 1920 px wide", async () => {
  const { normalize } = await load("normalize.ts");
  const { slideClass, slideWidth, slideHeight } = await load("render.ts");
  const make = (formato) => normalize({ meta: { formato }, slides: [{ titulo: "A" }] });
  assert.doesNotMatch(slideClass(make("3:4"), 0), /fmt-/);
  assert.match(slideClass(make("9:16"), 0), / fmt-vertical$/);
  assert.match(slideClass(make("16:9"), 0), / fmt-wide$/);
  assert.deepEqual([slideWidth(make("16:9")), slideHeight(make("16:9"))], [1920, 1080]);
  assert.deepEqual([slideWidth(make("9:16")), slideHeight(make("9:16"))], [1080, 1920]);
});

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));

test("CP-04: in a real browser a thumbnail exports at 2560x1440 and a reel at 2160x3840", { timeout: 240000 }, async (t) => {
  if (!BUILT) return t.skip("island not built (npm run build:web)");
  let browser;
  try {
    browser = (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser;
  } catch {
    return t.skip("no browser available");
  }
  const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-formats-e2e-"));
  process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
  process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
  fs.mkdirSync(path.join(TMP, "projects", "e2e-formatos"), { recursive: true });
  const server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
    await page.goto(`http://127.0.0.1:${server.address().port}/carrosseis?p=e2e-formatos`);
    await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
    await page.click("[data-canvas-create]");
    await page.waitForSelector(".carousel-editor", { timeout: 60000 });
    const exportAs = async (destination) => {
      await page.selectOption('select[aria-label="Formato"]', destination);
      const [d] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.click('button[aria-label="Baixar este slide em PNG"]')]);
      const buf = fs.readFileSync(await d.path());
      return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    };
    assert.deepEqual(await exportAs("thumbnail"), { w: 2560, h: 1440 });
    assert.match(await page.locator('select[aria-label="Qualidade do PNG"]').innerText(), /2560×1440 · máxima/);
    assert.match(await page.locator('[data-slide-index="0"] .slide').getAttribute("class"), /fmt-wide/);
    assert.deepEqual(await exportAs("reels"), { w: 2160, h: 3840 });
    await page.close();
  } finally {
    await browser.close();
    server.close();
    try {
      fs.rmSync(TMP, { recursive: true, force: true });
    } catch {
      /* Windows may hold a handle */
    }
  }
});
