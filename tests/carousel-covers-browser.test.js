// EP-26.06 CP-06: hook variations in the real carousel editor. Builds variants from the templates, uses one, receives
// more from a chat capas block and fills the chat with a request. Skipped without Chrome or the island build.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-carousel-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-covers-e2e-"));
const SLUG = "e2e-ganchos";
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
const items = (page) => page.locator("dialog[open] li").count();

test("CP-06: templates, use, chat capas block and chat request in a real browser", { timeout: 180000 }, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/carrosseis?p=${SLUG}`);
  await page.waitForSelector('[data-view="canvas-carousel"]', { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.waitForSelector(".carousel-editor", { timeout: 60000 });

  await page.click('button[aria-label="Ganchos: variações da capa"]');
  const dialog = page.locator("dialog[open]");
  await dialog.locator('button:has-text("Gerar pelos moldes")').click();
  await until(page, () => document.querySelectorAll("dialog[open] li").length === 2);

  await dialog.locator('button:has-text("Usar esta capa")').first().click();
  await until(page, () => /\[/.test(document.querySelector('[data-slide-index="0"] .s-titulo')?.textContent || ""));
  await until(page, () => /capa anterior/.test(document.querySelector("dialog[open]")?.textContent || ""));
  assert.equal(await items(page), 2, "the used variant left, the old cover came in");

  const boardId = await page.evaluate(
    () => location.hash.split("/")[2] || document.querySelector(".proto-item-card.active")?.dataset.canvasId,
  );
  await page.evaluate((id) => {
    const body = JSON.stringify({ capas: [{ angulo: "tempo", titulo: "Gancho do *chat*", texto: "Sub" }] });
    window.dispatchEvent(new CustomEvent("harness:canvas-apply", { detail: { boardId: id, kind: "carousel", blocks: [{ mode: "capas", body }] } }));
  }, boardId);
  await until(page, () => document.querySelectorAll("dialog[open] li").length === 3);
  assert.match(await dialog.innerText(), /Gancho do chat/);

  await dialog.locator('button:has-text("Pedir ao chat")').click();
  await until(page, () => (document.getElementById("studioChatInput")?.value || "").includes('mode="capas"'));
  assert.deepEqual(errors, []);
  await page.close();
});
