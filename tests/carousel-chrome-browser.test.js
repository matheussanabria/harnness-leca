// EP-26.10 CP-05: slide elements in the real editor. Progress bar in the top slot, layers hide and reorder,
// and everything survives a reload. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-chrome-e2e-"));
const SLUG = "e2e-elementos";
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

let server;
let browser;
let base;

test.before(async () => {
  if (!BUILT) return;
  try {
    const { launchBrowser } = require("../tools/atelier-pilot/lib/browser");
    browser = (await launchBrowser()).browser;
  } catch {
    return;
  }
  const { createServer } = require("../ui/server");
  server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  try {
    await browser?.close();
  } catch {
    /* already gone */
  }
  server?.close();
  try {
    fs.rmSync(TMP, { recursive: true, force: true });
  } catch {
    /* Windows may hold a handle */
  }
});

const skip = () => (!BUILT ? "island not built (npm run build:web)" : !browser ? "no browser available" : false);
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 60000 });

test("CP-05: progress bar in the top slot, layers hide and reorder, all kept after reload", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  // Since EP-26.14 both controls live in the Camadas inspector: slot layout on its Carrossel tab, layers on the first.
  await page.click('button[aria-label="Camadas do slide"]');
  const inspector = page.locator('aside[aria-label^="Inspetor"]');
  await inspector.locator('[role="tab"]:has-text("Carrossel")').click();
  const elements = inspector.locator('fieldset:has(legend:has-text("Elementos do slide"))');
  await elements.locator('label:has-text("Direita") select').first().selectOption("progresso");
  await elements.locator('select:has(option[value="barra"])').selectOption("barra");
  await until(page, () => !!document.querySelector('[data-slide-index="0"] .s-top .s-prog-barra'));
  await inspector.locator('[role="tab"]:has-text("Camadas")').click();
  await inspector.locator('button[aria-label="Esconder Linha de destaque"]').click();
  await inspector.locator('button[aria-label="Subir Título"]').click();
  await until(page, () => !document.querySelector('[data-slide-index="0"] .s-linha'));
  if (process.env.CHROME_SHOT) await page.screenshot({ path: process.env.CHROME_SHOT });
  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector('[data-slide-index="0"] .slide', { timeout: 60000 });
  const state = await page.evaluate(() => {
    const s = document.querySelector('[data-slide-index="0"] .slide');
    const html = s.innerHTML;
    return { bar: !!s.querySelector(".s-top .s-prog-barra"), line: !!s.querySelector(".s-linha"), titleFirst: html.indexOf("s-titulo") < html.indexOf("s-texto") };
  });
  assert.deepEqual(state, { bar: true, line: false, titleFirst: true });
  assert.match(await page.locator('[data-slide-index="1"] .slide').innerHTML(), /s-linha/, "the other slides keep their line");
  assert.deepEqual(errors, []);
  await page.close();
});
