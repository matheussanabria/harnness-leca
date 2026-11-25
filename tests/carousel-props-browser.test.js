// EP-26.16: layer properties and handles in the real carousel editor. Selecting a layer shows its blocks (Posição,
// Dimensões, Layout, Tipografia, ...); typing in a field changes the slide; the frame and handles move and resize the
// layer; everything is saved and survives a reload. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-props-e2e-"));
const SLUG = "e2e-propriedades";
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
const titleStyle = (page) => page.locator('[data-slide-index="0"] .s-titulo').getAttribute("style");

test("CP-06: fields, frame, grip and handles change position, size and typography, and it all survives a reload", { timeout: 240000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  const dock = page.locator('aside[aria-label="Editor"]');

  // Nothing selected: the properties are the fields of the slide. Selecting the title shows the look blocks.
  await dock.locator('.dock-tab:has-text("Propriedades")').click();
  assert.equal(await dock.locator('fieldset:has(legend:has-text("Este slide"))').count(), 1);
  await dock.locator('.dock-tab:has-text("Camadas")').click();
  await dock.locator('[data-layer="titulo"] .inspector-node__name').click();
  await dock.locator('.dock-tab:has-text("Propriedades")').click();
  const blocks = await dock.locator(".lp-block__t").allInnerTexts();
  assert.deepEqual(blocks.map((x) => x.trim()), ["Posição", "Dimensões", "Layout", "Tipografia", "Aparência", "Preenchimento", "Contorno"]);

  // Fields write to the slide.
  await dock.locator('input[aria-label="Deslocamento X"]').fill("24");
  await dock.locator('input[aria-label="Deslocamento Y"]').fill("-10");
  await dock.locator('input[aria-label="Tamanho da fonte (px)"]').fill("96");
  await dock.locator('input[aria-label="Cor do texto"]').fill("#ff3300");
  await dock.locator('select[aria-label="Peso"]').selectOption("900");
  await until(page, () => /translate\(24px,-10px\)/.test(document.querySelector('[data-slide-index="0"] .s-titulo')?.getAttribute("style") || ""));
  const style = await titleStyle(page);
  assert.match(style, /font-size:96px/);
  assert.match(style, /color:#ff3300/);
  assert.match(style, /font-weight:900/);

  // The frame follows the layer; the grip moves it and a handle resizes it.
  const frame = page.locator("[data-layer-frame]");
  await frame.waitFor({ timeout: 60000 });
  const grip = frame.locator(".lh__grip");
  const g = await grip.boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x + g.width / 2 + 60, g.y + g.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  const moved = /translate\((-?[\d.]+)px,(-?[\d.]+)px\)/.exec(await titleStyle(page));
  assert.ok(Number(moved[1]) > 24 && Number(moved[2]) > -10, `moved to ${moved[0]}`);
  const handle = frame.locator('.lh__h[data-h="e"]');
  const h = await handle.boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 - 80, h.y + h.height / 2, { steps: 5 });
  await page.mouse.up();
  assert.match(await titleStyle(page), /width:\d+px/);
  assert.notEqual(await dock.locator('input[aria-label="Largura"]').inputValue(), "", "the width field follows the handle");

  if (process.env.PROPS_SHOT) await page.screenshot({ path: process.env.PROPS_SHOT });

  // Clicking on the slide selects the layer under the pointer, and the reset goes back to automatic.
  await page.locator('[data-slide-index="0"] .s-texto').click();
  assert.equal(await dock.locator('[data-layer="texto"].is-selected').count(), 0, "the tree is on the Propriedades tab");
  await dock.locator('.dock-tab:has-text("Ambos")').click();
  await until(page, () => !!document.querySelector('[data-layer="texto"].is-selected'));

  await dock.locator('[data-layer="titulo"] .inspector-node__name').click();
  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector('[data-slide-index="0"] .slide', { timeout: 60000 });
  assert.match(await titleStyle(page), /font-size:96px/, "the look came back after the reload");
  await dock.locator('[data-layer="titulo"] .inspector-node__name').click();
  await dock.locator('button:has-text("Voltar ao automático")').click();
  await until(page, () => !/translate|font-size:96px/.test(document.querySelector('[data-slide-index="0"] .s-titulo')?.getAttribute("style") || ""));

  // A locked layer shows a dashed frame, no handles, and disabled fields.
  await dock.locator('button[aria-label="Travar Título"]').click();
  await until(page, () => !!document.querySelector("[data-layer-frame].is-locked"));
  assert.equal(await page.locator("[data-layer-frame] .lh__h").count(), 0);
  assert.equal(await dock.locator('input[aria-label="Deslocamento X"]').isDisabled(), true);
  assert.deepEqual(errors, []);
  await page.close();
});