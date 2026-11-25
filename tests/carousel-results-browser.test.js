// EP-26.08 CP-06: results in the real carousel editor. Registers a publication, reloads, and compares by angle across
// the project's carousels. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-results-e2e-"));
const SLUG = "e2e-resultados";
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
const field = (dialog, label) => dialog.locator(`label:has-text("${label}") input`).first();

test("CP-06: register, reload and compare results in a real browser", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });

  const open = async () => {
    await page.click('button[aria-label="Resultados das publicações"]');
    return page.locator("dialog[open]");
  };
  let dialog = await open();
  const register = dialog.locator('button:has-text("Registrar")').last();
  assert.equal(await register.isDisabled(), true, "no reach, no register");
  await dialog.locator('label:has-text("Ângulo") select').selectOption("tempo");
  await field(dialog, "Alcance").fill("1200");
  await field(dialog, "Salvamentos").fill("36");
  await field(dialog, "Conversas").fill("3");
  await register.click();
  await until(page, () => /1 publicação/.test(document.querySelector("dialog[open]")?.textContent || ""));
  assert.match(await dialog.innerText(), /salvamento 3%/);
  assert.match(await dialog.innerText(), /amostra pequena/);
  await dialog.locator('button:has-text("Fechar")').last().click();

  await until(page, () => /Salvo/.test(document.querySelector(".carousel-status")?.textContent || ""));
  await page.reload();
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });
  dialog = await open();
  await until(page, () => /1 publicação/.test(document.querySelector("dialog[open]")?.textContent || ""));

  await dialog.locator('button:has-text("Comparar")').click();
  await until(page, () => !!document.querySelector("dialog[open] .carousel-results__table"));
  const table = await dialog.locator(".carousel-results__table").innerText();
  assert.match(table, /Tempo/);
  assert.match(table, /1\.200|1200/);
  assert.deepEqual(errors, []);
  await page.close();
});
