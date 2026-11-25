// EP-26.05 CP-07: the automatic review in the real carousel editor. Imports a script with problems, checks the count,
// the card badge and a contrast finding measured on the painted slide, then fills the chat composer.
// Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-review-e2e-"));
const SLUG = "e2e-revisor";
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

const SCRIPT = JSON.stringify({
  slides: [
    { tipo: "capa", titulo: "Venda 40% mais com um sistema feito sob medida para o seu negócio de bairro crescer" },
    { titulo: "Só hoje", texto: "Últimas vagas para o teste." },
    { tipo: "cta", titulo: "Chame no *WhatsApp*" },
  ],
});

test("CP-07: review count, card badge, contrast and the chat prefill in a real browser", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  await page.click('button[aria-label="Importar roteiro (JSON ou texto)"]');
  await page.fill(".carousel-dialog textarea", SCRIPT);
  await page.click('button:has-text("Montar carrossel")');
  await until(page, () => document.querySelectorAll(".carousel-card .slide").length === 3);

  const reviewButton = page.locator('button[aria-label="Revisão automática do carrossel"]');
  await until(page, () => /Revisão \([1-9]/.test(document.querySelector('[aria-label="Revisão automática do carrossel"]')?.textContent || ""));
  assert.match(await page.locator('[data-slide-index="1"] .carousel-card__issues').innerText(), /[1-9]/);

  // A highlight colour that fails on the light slide must show up as a contrast finding.
  await page.click('[data-slide-index="2"]', { position: { x: 5, y: 5 } });
  await page.locator('.dock-tab:has-text("Carrossel")').click();
  await page.locator('.dock-sec__head:has-text("Marca e perfil")').click();
  await page.locator('label:has-text("Destaque (fundo claro)") input').fill("#ffff66");
  await page.locator('label:has-text("Destaque (fundo escuro)") input').fill("#ffff66");
  await reviewButton.click();
  const panel = page.locator('section[aria-label="Revisão do carrossel"]');
  await until(page, () => /contraste/.test(document.querySelector('section[aria-label="Revisão do carrossel"]')?.textContent || ""));
  const text = await panel.innerText();
  if (process.env.REVIEW_DEBUG) console.log(text);
  assert.match(text, /Gancho com \d+ caracteres/);
  assert.match(text, /Urgência ou escassez/);
  assert.match(text, /"40%" não está no perfil/);

  if (process.env.REVIEW_SHOT) await page.screenshot({ path: process.env.REVIEW_SHOT });
  await panel.locator('button:has-text("Revisar com o perfil no chat")').click();
  await until(page, () => (document.getElementById("studioChatInput")?.value || "").includes("Revise este carrossel"));
  assert.deepEqual(errors, []);
  await page.close();
});
