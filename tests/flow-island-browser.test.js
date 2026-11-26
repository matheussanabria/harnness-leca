// EP-21.08: the Flow editor in a real browser, against the real server (CP-01 to CP-09). Skipped when no Chrome is
// available. The island build (ui/public/dist) must exist: npm run build:web.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const BUILT = fs.existsSync(path.join(ROOT, "ui/public/dist/islands")) &&
  fs.readdirSync(path.join(ROOT, "ui/public/dist/islands")).some((f) => f.startsWith("canvas-diagram-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-flow-e2e-"));
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
const SLUG = "e2e-fluxo";
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

const SLOW = { timeout: 120000 };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
/** Reads until the value matches: React renders after the keypress that caused the change, so a single read races. */
async function eventually(read, expected, message) {
  let last;
  for (let i = 0; i < 50; i += 1) {
    last = await read();
    try { assert.deepEqual(last, expected); return; } catch { /* not yet */ }
    await wait(100);
  }
  assert.deepEqual(last, expected, message);
}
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
const nodes = (page) => page.locator(".react-flow__node").count();
const edges = (page) => page.locator(".react-flow__edge").count();
const handle = (page, id, kind) => page.locator(`.react-flow__node[data-id="${id}"] .react-flow__handle.${kind}`).first();
const body = (page, id) => page.locator(`.react-flow__node[data-id="${id}"]`);
const toast = async (page) => (await page.locator(".flow-toast").innerText()).trim();

/** Opens the Diagramas tab and creates a new flow through the New menu (the starter has n1 -> n2 -> n3). */
async function createFlow(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 }, acceptDownloads: true, ...options });
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.click('[data-canvas-template="flow"]');
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  return page;
}

/** Opens the most recently updated flow of the project from the catalog. */
async function openLatest() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  try {
    await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 8000 });
  } catch {
    await page.click(".proto-item-card");
    await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  }
  return page;
}

const saved = (page) => until(page, () => document.querySelector(".diagram-status")?.innerText.includes("Salvo"));

test("CP-01 CP-02 Fluxo is in the New menu and opens the editor; the palette adds by click and by drag", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  await page.click("[data-canvas-create]");
  assert.equal(await page.locator("[data-canvas-template]").count(), 7);
  assert.match(await page.locator('[data-canvas-template="flow"]').innerText(), /Fluxo/);
  await page.click('[data-canvas-template="flow"]');
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  await eventually(() => nodes(page), 3);
  await eventually(() => edges(page), 2);
  assert.equal(await page.locator(".flow-chip").count(), 7);
  assert.match(await page.locator(".proto-card-badge").first().innerText(), /Fluxo/);

  await page.click('[data-palette-type="agent"]');
  await eventually(() => nodes(page), 4);
  await eventually(() => page.locator(".flow-node--selected").count(), 1, "the new node is selected");
  assert.match(await page.locator(".flow-node--selected").innerText(), /Agente/);

  const stage = page.locator(".flow-stage");
  await page.locator('[data-palette-type="decision"]').dragTo(stage, { targetPosition: { x: 200, y: 520 } });
  await eventually(() => nodes(page), 5);
  assert.equal(await page.locator('[data-node-type="decision"]').count(), 1);
  assert.deepEqual(await page.locator(".flow-port__label").allInnerTexts(), ["sim", "não"]);
  await page.close();
});

test("CP-03 CP-04 connecting follows the ports; refused connections explain why and change nothing", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await createFlow();
  await page.locator('[data-palette-type="decision"]').dragTo(page.locator(".flow-stage"), { targetPosition: { x: 200, y: 520 } });
  const decision = (await page.locator('[data-node-type="decision"]').locator("xpath=ancestor::*[@data-id]").first().getAttribute("data-id"));
  const before = await edges(page);
  await handle(page, "n2", "source").dragTo(handle(page, decision, "target"));
  await until(page, (n) => document.querySelectorAll(".react-flow__edge").length === n, before + 1);

  await handle(page, "n2", "source").dragTo(handle(page, decision, "target"));
  assert.equal(await toast(page), "Essas portas já estão ligadas.");
  await eventually(() => edges(page), before + 1);

  await handle(page, "n2", "source").dragTo(handle(page, "n2", "target"));
  assert.equal(await toast(page), "Um nó não pode ligar a ele mesmo.");

  await handle(page, "n2", "source").dragTo(body(page, "n1"));
  assert.match(await toast(page), /não tem essa porta de entrada/);
  await eventually(() => edges(page), before + 1, "nothing was created by the refusals");
  await page.close();
});

test("CP-05 the properties panel edits label, type, group and params", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await createFlow();
  await body(page, "n2").click();
  await page.fill('[aria-label="Rótulo"]', "Revisar pedido");
  await page.press('[aria-label="Rótulo"]', "Enter");
  await eventually(async () => /Revisar pedido/.test(await body(page, "n2").innerText()), true);

  await page.selectOption('select[aria-label="Tipo"]', "agent");
  await eventually(() => body(page, "n2").locator('[data-node-type="agent"]').count(), 1);

  await page.fill('[aria-label="Grupo"]', "Etapa 1");
  await page.press('[aria-label="Grupo"]', "Enter");
  await eventually(async () => (await page.locator(".flow-node__group").allInnerTexts())[0], "Etapa 1");

  await page.fill('[aria-label="Nova chave"]', "modelo");
  await page.fill('[aria-label="Novo valor"]', "sonnet");
  await page.click('[aria-label="Adicionar parâmetro"]');
  assert.equal(await page.locator('[aria-label="Valor de modelo"]').inputValue(), "sonnet");
  await page.click('[aria-label="Remover modelo"]');
  await eventually(() => page.locator('[aria-label="Valor de modelo"]').count(), 0, "an empty param is removed");
  await page.close();
});

test("CP-06 shortcuts: Delete takes the edges along, Ctrl+Z and Ctrl+Y walk the history, Ctrl+D and arrows", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await createFlow();
  const position = async (id) => (await body(page, id).evaluate((el) => el.style.transform));
  await body(page, "n2").click();
  await page.keyboard.press("Delete");
  await eventually(async () => [await nodes(page), await edges(page)], [2, 0]);
  await page.keyboard.press("Control+z");
  await eventually(async () => [await nodes(page), await edges(page)], [3, 2]);
  await page.keyboard.press("Control+y");
  await eventually(async () => [await nodes(page), await edges(page)], [2, 0]);
  await page.keyboard.press("Control+z");

  await body(page, "n3").click();
  const start = await position("n3");
  await page.keyboard.press("ArrowRight");
  await eventually(async () => (await position("n3")) !== start, true, "the arrow moved the selected node");
  await page.keyboard.press("Control+z");
  await eventually(() => position("n3"), start, "and one Ctrl+Z puts it back");

  await page.keyboard.press("Control+d");
  await eventually(() => nodes(page), 4);
  await page.close();
});

test("CP-07 an executable flow marks cycles in red and refuses a connection that closes one", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await createFlow();
  await page.locator('[data-palette-type="step"]').dragTo(page.locator(".flow-stage"), { targetPosition: { x: 200, y: 520 } });
  const step = await page.locator('.react-flow__node[data-id]:not([data-id^="n1"]):not([data-id="n2"]):not([data-id="n3"])').first().getAttribute("data-id");
  await handle(page, "n2", "source").dragTo(handle(page, step, "target"));
  await until(page, () => document.querySelectorAll(".react-flow__edge").length === 3);

  await page.selectOption(".flow-purpose select", "executable");
  await handle(page, step, "source").dragTo(handle(page, "n2", "target"));
  assert.equal(await toast(page), "Um fluxo executável não pode ter ciclos.");
  await eventually(() => edges(page), 3);
  await eventually(() => page.locator(".flow-node--cycle").count(), 0);

  await page.selectOption(".flow-purpose select", "doc");
  await handle(page, step, "source").dragTo(handle(page, "n2", "target"));
  await until(page, () => document.querySelectorAll(".react-flow__edge").length === 4);
  await page.selectOption(".flow-purpose select", "executable");
  await eventually(() => page.locator(".flow-node--cycle").count(), 2, "n2 and the new step sit on the cycle");
  await page.close();
});

test("CP-08 autosave survives a reload; a stale tab gets the conflict banner and can keep its version", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const a = await createFlow();
  await body(a, "n2").click();
  await a.fill('[aria-label="Rótulo"]', "Salvo no servidor");
  await a.press('[aria-label="Rótulo"]', "Enter");
  await saved(a);
  await wait(1500);
  await a.reload();
  await a.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  assert.match(await body(a, "n2").innerText(), /Salvo no servidor/, "the change survives a reload");

  const b = await openLatest();
  await body(a, "n2").click();
  await a.fill('[aria-label="Rótulo"]', "Versão da aba A");
  await a.press('[aria-label="Rótulo"]', "Enter");
  await saved(a);
  await wait(1500);
  await body(b, "n3").click();
  await b.fill('[aria-label="Rótulo"]', "Versão da aba B");
  await b.press('[aria-label="Rótulo"]', "Enter");
  await b.waitForSelector(".diagram-banner", { timeout: 30000 });
  await b.click('button:has-text("Manter a minha")');
  await until(b, () => !document.querySelector(".diagram-banner"));
  await a.close();
  await b.close();
});

test("CP-09 exporting downloads SVG, PNG and JSON named after the title", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await createFlow();
  const names = {};
  for (const [label, ext] of [["SVG", ".svg"], ["PNG", ".png"], ["JSON (flow@1)", ".json"]]) {
    await page.click('.flow-editor button:has-text("Exportar")');
    const [download] = await Promise.all([page.waitForEvent("download"), page.click(`[role="menuitem"]:has-text("${label}")`)]);
    assert.ok(download.suggestedFilename().endsWith(ext), `${label}: ${download.suggestedFilename()}`);
    names[ext] = download;
  }
  assert.match(names[".svg"].suggestedFilename(), /^Novo-fluxo/);
  const json = JSON.parse(fs.readFileSync(await names[".json"].path(), "utf8"));
  assert.equal(json.schema, "flow@1");
  assert.equal(json.graph.nodes.length, 3);
  const svg = fs.readFileSync(await names[".svg"].path(), "utf8");
  assert.equal((svg.match(/<rect /g) || []).length, 6);
  const png = fs.readFileSync(await names[".png"].path());
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  await page.close();
});