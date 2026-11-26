// EP-21.09: "Organizar" in a real browser, against the real server (CP-06, CP-07, CP-08). Skipped when no Chrome is
// available. The island build (ui/public/dist) must exist: npm run build:web.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const BUILT = fs.existsSync(path.join(ROOT, "ui/public/dist/islands")) &&
  fs.readdirSync(path.join(ROOT, "ui/public/dist/islands")).some((f) => f.startsWith("canvas-diagram-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-flow-layout-e2e-"));
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
const SLUG = "e2e-layout";
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

const SLOW = { timeout: 120000 };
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

/** Reads until the value matches: React renders after the gesture that caused the change, so a single read races. */
async function eventually(read, check, message) {
  let last;
  for (let i = 0; i < 80; i += 1) {
    last = await read();
    if (check(last)) return last;
    await wait(100);
  }
  assert.fail(`${message} (last: ${JSON.stringify(last)})`);
}

/** Node positions as the editor draws them (the transform of each React Flow node), by node id. */
const positions = (page) =>
  page.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll(".react-flow__node")].map((el) => {
      const m = /translate\((-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec(el.style.transform) || [];
      return [el.getAttribute("data-id"), { x: Number(m[1]), y: Number(m[2]) }];
    })));

async function openPage() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const seen = { requests: [], workers: [] };
  page.on("request", (request) => seen.requests.push(request.url()));
  page.on("worker", (worker) => seen.workers.push(worker.url()));
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  return { page, seen };
}

async function createFlow() {
  const opened = await openPage();
  await opened.page.click("[data-canvas-create]");
  await opened.page.click('[data-canvas-template="flow"]');
  await opened.page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  return opened;
}

const organize = async (page, label) => {
  await page.click('.flow-editor button:has-text("Organizar")');
  await page.click(`[role="menuitem"]:has-text("${label}")`);
};

test("CP-06 CP-08 Organizar lays the flow out, is one undo step, and ELK loads only then, in a Worker", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page, seen } = await createFlow();
  assert.equal(seen.requests.some((url) => url.includes("elk-worker")), false, "opening a flow does not fetch ELK");
  assert.equal(seen.workers.length, 0);
  await page.click('[data-palette-type="agent"]');
  const before = await positions(page);

  await organize(page, "De cima para baixo");
  const down = await eventually(() => positions(page), (p) => JSON.stringify(p) !== JSON.stringify(before), "the nodes did not move");
  assert.ok(seen.requests.some((url) => url.includes("elk-worker")), "ELK was fetched on demand");
  assert.ok(seen.workers.some((url) => url.includes("elk-worker")), "and it runs in a Worker, off the main thread");
  assert.ok(down.n2.y > down.n1.y && down.n3.y > down.n2.y, `top to bottom: ${JSON.stringify(down)}`);

  await organize(page, "Da esquerda para a direita");
  const right = await eventually(() => positions(page), (p) => p.n2.x > p.n1.x && p.n3.x > p.n2.x, "left to right did not apply");
  assert.notDeepEqual(right, down);

  // Two layouts are two history steps; one Ctrl+Z reverts only the last one.
  await page.locator(".react-flow__node").first().click();
  await page.keyboard.press("Control+z");
  await eventually(() => positions(page), (p) => p.n2.y > p.n1.y && p.n3.y > p.n2.y, "Ctrl+Z did not go back to the top-to-bottom layout");
  await page.keyboard.press("Control+z");
  await eventually(() => positions(page), (p) => JSON.stringify(p) === JSON.stringify(before), "a second Ctrl+Z did not restore the original positions");
  await page.close();
});

test("CP-07 a flow stored without coordinates (an AI answer) opens organized, not stacked at the origin", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page } = await openPage();
  const status = await page.evaluate(async (slug) => {
    const node = (id, type) => ({ id, type, label: `Passo ${id}`, params: {} });
    const data = {
      schema: "flow@1", purpose: "doc",
      graph: {
        nodes: [node("a", "start"), node("b", "step"), node("c", "decision"), node("d", "agent"), node("e", "end")],
        edges: [{ id: "1", from: "a", to: "b" }, { id: "2", from: "b", to: "c" }, { id: "3", from: "c", to: "d", fromPort: "yes" }, { id: "4", from: "c", to: "e", fromPort: "no" }, { id: "5", from: "d", to: "e" }],
      },
      layout: { positions: {} },
    };
    const response = await fetch(`/api/canvas/boards?project=${slug}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "flow", title: "Fluxo da IA", data }),
    });
    return response.status;
  }, SLUG);
  assert.equal(status, 201);
  await page.reload();
  await page.waitForSelector(".proto-item-card", { timeout: 60000 });
  await page.click('.proto-item-card:has-text("Fluxo da IA")');
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  const placed = await eventually(
    () => positions(page),
    (p) => new Set(Object.values(p).map((at) => `${at.x},${at.y}`)).size === 5,
    "the nodes stayed stacked",
  );
  assert.ok(placed.a.x < placed.b.x && placed.b.x < placed.c.x, `a chain reads left to right: ${JSON.stringify(placed)}`);
  await page.waitForSelector('.diagram-status:has-text("Salvo")', { timeout: 30000 });
  await wait(1500);
  await page.reload();
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  const again = await eventually(() => positions(page), (p) => Object.keys(p).length === 5, "the flow did not reopen");
  assert.equal(new Set(Object.values(again).map((at) => `${at.x},${at.y}`)).size, 5, "the layout was saved: it does not run again from zero");
  await page.close();
});