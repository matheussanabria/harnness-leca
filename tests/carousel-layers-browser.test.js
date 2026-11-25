// EP-26.14 CP-06 and EP-26.15 CP-01 to CP-04: the dock in the real carousel editor. It is fixed with four sections, a lock blocks editing, drag reorders, a CTA is added and drawn, and everything
// survives a reload. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-layers-e2e-"));
const SLUG = "e2e-camadas";
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

let server;
let browser;
let base;

test.before(async () => {
  if (!BUILT) return;
  try {
    browser = (await require("../tools/atelier-pilot/lib/browser").launchBrowser()).browser;
  } catch {
    return;
  }
  server = require("../ui/server").createServer();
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
const slideHtml = (page, i = 0) => page.locator(`[data-slide-index="${i}"] .slide`).innerHTML();

test("CP-06: dock, lock, drag, CTA element and reload in a real browser", { timeout: 240000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });

  // CP-01: the dock is already there, fixed, with its four sections; the Slide one is open.
  const inspector = page.locator('aside[aria-label="Editor"]');
  await inspector.waitFor({ timeout: 60000 });
  const tabs = await inspector.locator('[role="tab"]').allInnerTexts();
  assert.deepEqual(tabs.map((x) => x.trim()), ["Ambos", "Camadas", "Propriedades", "Carrossel"]);
  assert.equal(await inspector.locator('[role="tab"][aria-selected="true"]').innerText().then((x) => x.trim()), "Ambos");
  assert.equal(await page.locator('button[aria-label="Painel lateral"]').getAttribute("aria-pressed"), "true");

  // CP-02: the lock makes the title read-only on the slide.
  assert.match(await slideHtml(page), /<h2 class="s-titulo"[^>]*contenteditable/);
  await inspector.locator('button[aria-label="Travar Título"]').click();
  await until(page, () => !document.querySelector('[data-slide-index="0"] .s-titulo')?.hasAttribute("contenteditable"));
  assert.equal(await inspector.locator('button[aria-label="Subir Título"]').isDisabled(), true);
  assert.equal(await inspector.locator('button[aria-label="Esconder Título"]').isDisabled(), true);

  // CP-04: drag the text onto the highlight line (the starter slide has only title, line and text).
  const order = () =>
    page.evaluate(() => [...document.querySelectorAll('[data-slide-index="0"] .s-corpo > *')].map((e) => e.className.split(" ")[0]));
  assert.deepEqual(await order(), ["s-titulo", "s-linha", "s-texto"]);
  await inspector.locator('[data-layer="texto"]').dragTo(inspector.locator('[data-layer="linha"]'));
  await until(page, () => document.querySelector('[data-slide-index="0"] .s-corpo')?.children[1]?.classList.contains("s-texto"));
  assert.deepEqual(await order(), ["s-titulo", "s-texto", "s-linha"]);

  // CP-05: add a CTA from the Carrossel tab; it becomes a layer and is drawn on the slide.
  await inspector.locator('.dock-tab:has-text("Carrossel")').click();
  await inspector.locator('button:has-text("Botão CTA")').click();
  await inspector.locator('.dock-tab:has-text("Ambos")').click();
  await until(page, () => !!document.querySelector('[data-slide-index="0"] .s-el-cta'));
  await inspector.locator('[data-layer^="el:"] .inspector-node__name').click();
  await inspector.locator('label:has-text("Texto do botão") input').fill("Peça seu orçamento");
  await until(page, () => /Peça seu orçamento/.test(document.querySelector('[data-slide-index="0"] .s-el-cta')?.textContent || ""));

  // CP-02: the handle resizes the dock with the keyboard and with the mouse, inside 280..560 px.
  const sep = inspector.locator('[role="separator"]');
  const width = async () => Number(await sep.getAttribute("aria-valuenow"));
  assert.equal(await width(), 340);
  await sep.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await width(), 372);
  const box = await sep.boundingBox();
  await page.mouse.move(box.x + 5, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x - 55, box.y + 200, { steps: 4 });
  assert.match(await inspector.locator(".dock__width").innerText(), /\d+ px/);
  await page.mouse.up();
  assert.ok((await width()) >= 420 && (await width()) <= 440, `dragged width ${await width()}`);
  await page.mouse.move(box.x - 500, box.y + 200);
  await page.mouse.down();
  await page.mouse.move(box.x - 900, box.y + 200, { steps: 4 });
  await page.mouse.up();
  assert.ok((await width()) <= 560, "the dock never gets wider than 560 px");

  if (process.env.LAYERS_SHOT) await page.screenshot({ path: process.env.LAYERS_SHOT });

  // Everything is saved and comes back after a reload.
  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector('[data-slide-index="0"] .slide', { timeout: 60000 });
  const html = await slideHtml(page);
  assert.doesNotMatch(html.match(/<h2 class="s-titulo"[^>]*>/)[0], /contenteditable/, "the lock was kept");
  assert.match(html, /s-el-cta[^>]*><span>Peça seu orçamento<\/span>/);
  assert.deepEqual((await order()).slice(0, 3), ["s-titulo", "s-texto", "s-linha"], "the dragged order was kept");
  // CP-03/CP-04: the width survived the reload; collapse leaves a 48 px rail that also survives, and expanding restores it.
  const saved = await width();
  assert.ok(saved >= 420, "the width was kept");
  await inspector.locator('button[aria-label="Recolher painel"]').click();
  assert.equal(await page.locator("aside.dock--rail").count(), 1);
  assert.equal(await page.locator("aside.dock--rail").evaluate((e) => Math.round(e.getBoundingClientRect().width)), 48);
  assert.equal(await page.locator('button[aria-label="Painel lateral"]').getAttribute("aria-pressed"), "false");
  await page.reload();
  await page.waitForSelector("aside.dock--rail", { timeout: 60000 });
  await page.click('button[aria-label="Painel lateral"]');
  await page.waitForSelector('aside[aria-label="Editor"]:not(.dock--rail)');
  assert.equal(await width(), saved);
  assert.deepEqual(errors, []);
  await page.close();
});
