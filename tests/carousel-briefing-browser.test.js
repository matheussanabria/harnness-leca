// EP-26.03 CP-06: the briefing in the real carousel editor. Picks stage, awareness, structure and CTA, builds the
// skeleton, reloads, and checks what the chat would receive. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-briefing-e2e-"));
const SLUG = "e2e-briefing";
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

test("CP-06: briefing, skeleton, reload and chat state in a real browser", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.addEventListener("harness:canvas-state", (e) => {
      if (e.detail) window.__lastOutline = e.detail.outline;
    });
  });
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });

  await page.click('button[aria-label="Briefing: funil, ângulo e estrutura"]');
  const dialog = page.locator("dialog.carousel-dialog[open]");
  await dialog.locator('label:has-text("Objetivo do carrossel") textarea').fill("Mostrar que o caderno é um risco");
  await dialog.locator('label:has-text("Etapa do funil") select').selectOption("atrair");
  await dialog.locator('label:has-text("Nível de consciência") select').selectOption("1");
  await dialog.locator('label:has-text("Ângulo") select').selectOption("risco");
  const structure = dialog.locator('label:has-text("Estrutura") select');
  assert.match(await structure.locator('option[value="mito-verdade"]').innerText(), /recomendada/);
  await structure.selectOption("mito-verdade");
  await dialog.locator('label:has-text("CTA do último slide") select').selectOption("comentar");
  await dialog.locator('button:has-text("Montar esqueleto")').click();
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 4);
  assert.equal(await page.locator('[data-slide-index="1"] .lay-riscados').count(), 1);

  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector('[data-slide-index="3"] .slide', { timeout: 60000 });
  await until(page, () => (window.__lastOutline || "").includes("Briefing do carrossel"));
  const outline = await page.evaluate(() => window.__lastOutline);
  assert.match(outline, /Objetivo: Mostrar que o caderno é um risco/);
  assert.match(outline, /Mito e verdade, de 4 a 6 slides/);
  assert.match(outline, /Roteiro atual \(JSON\):/);

  await page.click('button[aria-label="Briefing: funil, ângulo e estrutura"]');
  assert.equal(await page.locator('dialog[open] label:has-text("Estrutura") select').inputValue(), "mito-verdade");
  assert.deepEqual(errors, []);
  await page.close();
});
