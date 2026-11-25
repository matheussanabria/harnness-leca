// EP-26.14 CP-06: the Atelier-style inspector in the real carousel editor. The Camadas button is on the toolbar, the
// inspector opens with its three tabs, a lock blocks editing, drag reorders, a CTA is added and drawn, and everything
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

test("CP-06: Camadas button, tabs, lock, drag, CTA element and reload in a real browser", { timeout: 240000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });

  // CP-01: one click on the toolbar opens the inspector with its three tabs, Camadas active.
  await page.click('button[aria-label="Camadas do slide"]');
  const inspector = page.locator('aside[aria-label^="Inspetor"]');
  await inspector.waitFor({ timeout: 60000 });
  const tabs = await inspector.locator('[role="tab"]').allInnerTexts();
  assert.deepEqual(tabs.map((x) => x.trim()), ["Camadas", "Propriedades", "Carrossel"]);
  assert.equal(await inspector.locator('[role="tab"][aria-selected="true"]').innerText().then((x) => x.trim()), "Camadas");
  assert.equal(await page.locator('button[aria-label="Camadas do slide"]').getAttribute("aria-pressed"), "true");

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
  await inspector.locator('[role="tab"]:has-text("Carrossel")').click();
  await inspector.locator('button:has-text("Botão CTA")').click();
  await until(page, () => !!document.querySelector('[data-slide-index="0"] .s-el-cta'));
  assert.equal(await inspector.locator('[role="tab"][aria-selected="true"]').innerText().then((x) => x.trim()), "Camadas");
  await inspector.locator('[data-layer^="el:"] .inspector-node__name').click();
  await inspector.locator('[role="tab"]:has-text("Propriedades")').click();
  await inspector.locator('label:has-text("Texto do botão") input').fill("Peça seu orçamento");
  await until(page, () => /Peça seu orçamento/.test(document.querySelector('[data-slide-index="0"] .s-el-cta')?.textContent || ""));

  if (process.env.LAYERS_SHOT) await page.screenshot({ path: process.env.LAYERS_SHOT });

  // Everything is saved and comes back after a reload.
  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector('[data-slide-index="0"] .slide', { timeout: 60000 });
  const html = await slideHtml(page);
  assert.doesNotMatch(html.match(/<h2 class="s-titulo"[^>]*>/)[0], /contenteditable/, "the lock was kept");
  assert.match(html, /s-el-cta[^>]*><span>Peça seu orçamento<\/span>/);
  assert.deepEqual((await order()).slice(0, 3), ["s-titulo", "s-texto", "s-linha"], "the dragged order was kept");
  assert.deepEqual(errors, []);
  await page.close();
});
