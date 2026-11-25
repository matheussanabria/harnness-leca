// EP-26.01 CP-10: the carousel island in a real browser against the real server, on a throwaway project.
// Skipped when no Chrome is available or the island build (ui/public/dist) is missing: npm run build:web.
// Set CAROUSEL_PNG_OUT=<folder> to keep the exported PNGs for a visual check against the MVP (CP-11).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-carousel-e2e-"));
const SLUG = "e2e-carrossel";
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

const SLOW = { timeout: 180000 };
const ROTEIRO = fs.readFileSync(path.join(__dirname, "fixtures/carousel/carrossel-1-apresentacao.json"), "utf8");
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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
  try { await browser?.close(); } catch { /* already gone */ }
  server?.close();
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* Windows may hold a handle */ }
});

const skip = () => (!BUILT ? "island not built (npm run build:web)" : !browser ? "no browser available" : false);
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 60000 });
const cards = (page) => page.locator(".carousel-card").count();
const saved = (page) => until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));

/** Width and height from the PNG IHDR chunk. @param {Buffer} buf */
const pngSize = (buf) => ({ sig: buf.subarray(1, 4).toString(), w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) });

test("CP-10: create, import, edit, reload, chat block and PNG export in a real browser", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 3);

  await page.click('button[aria-label="Importar roteiro (JSON ou texto)"]');
  await page.fill(".carousel-dialog textarea", ROTEIRO);
  await page.click('button:has-text("Montar carrossel")');
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 7);
  assert.match(await page.locator('[data-slide-index="0"] .s-titulo').innerHTML(), /<span class="hl">Codificadores de Negócios<\/span>/);

  const title = page.locator('[data-slide-index="1"] [data-campo="titulo"]');
  await title.click();
  await page.keyboard.press("Control+A");
  await page.keyboard.type("Título editado no harness");
  await wait(1200);
  await saved(page);
  await page.reload();
  await page.waitForSelector('[data-slide-index="1"] .s-titulo', { timeout: 60000 });
  assert.equal(await page.locator('[data-slide-index="1"] .s-titulo').innerText(), "Título editado no harness");
  assert.equal(await cards(page), 7);

  // A chat answer arrives as the bridge event: the slides change in one step that undo reverts.
  const boardId = await page.evaluate(() => location.hash.split("/")[2] || document.querySelector(".proto-item-card.active")?.dataset.canvasId);
  await page.evaluate((id) => {
    const body = JSON.stringify({ slides: [{ tipo: "capa", titulo: "Do *chat*" }, { tipo: "cta", titulo: "Fim" }] });
    window.dispatchEvent(new CustomEvent("harness:canvas-apply", { detail: { boardId: id, kind: "carousel", blocks: [{ mode: "slides", body }] } }));
  }, boardId);
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 2);
  await page.click('button[aria-label="Desfazer (Ctrl+Z)"]');
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 7);

  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.click('button[aria-label="Baixar este slide em PNG"]')]);
  const file = await download.path();
  const size = pngSize(fs.readFileSync(file));
  assert.deepEqual(size, { sig: "PNG", w: 2160, h: 2880 });
  if (process.env.CAROUSEL_PNG_OUT) fs.copyFileSync(file, path.join(process.env.CAROUSEL_PNG_OUT, "harness-slide-01.png"));
  if (process.env.CAROUSEL_PNG_OUT) await exportForReview(page, process.env.CAROUSEL_PNG_OUT);
  assert.deepEqual(errors, []);
  await page.close();
});

/** CP-11 helper: keeps slide 3 (blocks) and, after importing roteiro 2, slide 4 (template "ia", light) for review. */
async function exportForReview(page, out) {
  const save = async (index, name) => {
    await page.click(`[data-slide-index="${index}"]`, { position: { x: 5, y: 5 } });
    const [d] = await Promise.all([page.waitForEvent("download", { timeout: 120000 }), page.click('button[aria-label="Baixar este slide em PNG"]')]);
    fs.copyFileSync(await d.path(), path.join(out, name));
  };
  await save(2, "harness-c1-slide-03.png");
  await page.click('button[title="Marca e slide"]');
  await page.locator('[data-slide-index="2"] [data-campo="titulo"]').click();
  await page.screenshot({ path: path.join(out, "harness-editor.png") });
  await page.click('button[aria-label="Importar roteiro (JSON ou texto)"]');
  await page.fill(".carousel-dialog textarea", fs.readFileSync(path.join(__dirname, "fixtures/carousel/carrossel-2-llm-no-trabalho.json"), "utf8"));
  await page.click('button:has-text("Montar carrossel")');
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 10);
  await save(3, "harness-c2-slide-04.png");
}
