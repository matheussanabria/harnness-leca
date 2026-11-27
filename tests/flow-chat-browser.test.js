// EP-21.10: the flow chat in a real browser, against the real server (CP-02 to CP-08). There is no model in a test, so the
// answers are fed to the REAL legacy bridge (`applyCanvasReply`, the module instance the app itself uses) in the format a
// model uses; what is checked is everything after it: the review, the repair request, accept, discard and undo.
// CP-09 (a real model) stays manual. Skipped when the island is not built (npm run build:web) or there is no Chrome.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-diagram-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-flow-chat-e2e-"));
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
const SLUG = "e2e-chat-fluxo";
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

async function eventually(read, check, message) {
  let last;
  for (let i = 0; i < 80; i += 1) {
    last = await read();
    if (check(last)) return last;
    await wait(100);
  }
  assert.fail(`${message} (last: ${JSON.stringify(last)})`);
}

/** Creates a flow (starter n1 -> n2 -> n3) and waits until the legacy bridge has its state. */
async function openFlow() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.click('[data-canvas-template="flow"]');
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  await page.evaluate(async () => {
    const bridge = await import("/js/modules/canvas-chat-bridge.js");
    window.__bridge = bridge;
    window.__sent = [];
    window.sendChatMessage = (...args) => window.__sent.push(args);
  });
  await eventually(() => page.evaluate(() => window.__bridge.wrapCanvasPrompt("x") !== "x"), Boolean, "the island did not publish its state to the chat");
  return page;
}

const reply = (page, answer) => page.evaluate((text) => window.__bridge.applyCanvasReply(text), answer);
const ids = (page) => page.evaluate(() => [...document.querySelectorAll(".flow-editor .react-flow__node")].map((n) => n.getAttribute("data-id")).sort());
const spot = (page, id) => page.evaluate((nodeId) => document.querySelector(`.react-flow__node[data-id="${nodeId}"]`)?.style.transform ?? "", id);
const flowBlock = (patch, say = "Fiz.") => `${say}\n<flow mode="merge">\n${JSON.stringify(patch)}\n</flow>`;
const INSERT = flowBlock({ nodes: [{ id: "revisar", type: "agent", label: "Revisor" }], edges: [["n2", "revisar"], ["revisar", "n3"]], remove: [["n2", "n3"]] }, "Inseri o Revisor entre Passo e Fim.");
const BAD = flowBlock({ edges: [["n2", "fantasma"]] }, "Liguei.");
const FIXED = flowBlock({ nodes: [{ id: "aviso", type: "step", label: "Avisar" }], edges: [["n2", "aviso"]] }, "Corrigi: o nó existe agora.");

test("CP-02 CP-07 the chat gets the flow rules and the graph without positions; an answer opens a review that changes nothing", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openFlow();
  const prompt = await page.evaluate(() => window.__bridge.wrapCanvasPrompt("coloque um revisor"));
  assert.match(prompt, /<flow mode="merge">/, "the chat got the flow rules");
  assert.match(prompt, /- n2 \(step\): Passo/);
  assert.match(prompt, /- n1 -> n2/);
  assert.doesNotMatch(prompt, /"x":|position/);
  const before = await ids(page);

  await reply(page, INSERT);
  await page.waitForSelector(".chat-review", { timeout: 30000 });
  assert.match(await page.locator(".chat-review__say").innerText(), /Inseri o Revisor entre Passo e Fim\./);
  const changes = await page.locator(".flow-review__changes li").allInnerTexts();
  assert.equal(changes.length, 4, changes.join(" | "));
  assert.ok(changes.some((c) => /Nó Revisor \(Agente\)/.test(c)));
  assert.ok(changes.some((c) => /Ligação Passo -> Fim/.test(c)));
  assert.deepEqual(await ids(page), before, "nothing changed yet");
  assert.equal(await page.locator(".flow-review__organize input").isChecked(), false, "reorganize is off by default");

  // The review opens on the proposal, with the new nodes and edges highlighted.
  await page.waitForSelector('img[alt^="Como o fluxo ficaria"]', { timeout: 30000 });
  const drawing = decodeURIComponent(await page.locator(".flow-review__after").getAttribute("src"));
  assert.equal(drawing.match(/data-mark="add"/g).length, 3, "one new node and two new edges");
  await page.click('[role="tab"]:has-text("Atual")');
  assert.equal(await page.locator(".flow-review__overlay").count(), 0);
  await page.click('[role="tab"]:has-text("Como ficaria")');
  await page.waitForSelector(".flow-review__after");
  await page.close();
});

test("CP-03 CP-04 discard keeps the flow; accept adds the node without moving the others, saves, and one Ctrl+Z undoes it", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openFlow();
  const before = await ids(page);
  const moved = { n1: await spot(page, "n1"), n2: await spot(page, "n2"), n3: await spot(page, "n3") };

  await reply(page, INSERT);
  await page.waitForSelector(".chat-review");
  await page.click('.chat-review button:has-text("Descartar")');
  await eventually(() => page.locator(".chat-review").count(), (n) => n === 0, "the review stayed open");
  assert.deepEqual(await ids(page), before);

  await reply(page, INSERT);
  await page.waitForSelector(".chat-review");
  await eventually(() => page.locator('.chat-review button:has-text("Aceitar")').isEnabled(), Boolean, "accept never became available");
  await page.click('.chat-review button:has-text("Aceitar")');
  await eventually(() => ids(page), (list) => list.includes("revisar"), "accepting did not add the node");
  for (const id of ["n1", "n2", "n3"]) assert.equal(await spot(page, id), moved[id], `${id} was not moved by accepting`);
  await page.waitForSelector(".chat-review__undo");
  await page.waitForSelector('.diagram-status:has-text("Salvo")', { timeout: 30000 });

  await page.keyboard.press("Control+z");
  await eventually(() => ids(page), (list) => !list.includes("revisar"), "one Ctrl+Z did not undo the chat change");
  assert.equal(await page.locator(".chat-review__undo").count(), 0, "the undo banner goes away");
  await page.close();
});

test("CP-05 CP-06 CP-08 an invalid answer is sent back once, automatically; a second one gives up with the flow untouched", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openFlow();
  const before = await ids(page);
  await reply(page, BAD);
  await page.waitForSelector(".chat-review__repairing", { timeout: 30000 });
  assert.equal(await page.locator(".chat-review").count(), 0, "an invalid answer is never offered for acceptance");
  const sent = await eventually(() => page.evaluate(() => window.__sent), (list) => list.length === 1, "the repair message was not sent to the chat");
  assert.match(sent[0][1].displayText, /^Correção automática: /);
  const composed = await page.evaluate(() => document.getElementById("studioChatInput")?.value ?? "");
  assert.match(composed, /não pôde ser aplicado/);
  assert.match(composed, /fantasma/, "the model gets the block it sent");

  await reply(page, FIXED);
  await page.waitForSelector(".chat-review", { timeout: 30000 });
  assert.equal(await page.locator(".chat-review__tag").innerText(), "Correção automática");
  assert.match(await page.locator(".chat-review__origin").innerText(), /primeira tentativa[\s\S]*não existe/i);
  await page.click('.chat-review button:has-text("Descartar")');

  await reply(page, BAD);
  await page.waitForSelector(".chat-review__repairing");
  await reply(page, BAD);
  await page.waitForSelector(".chat-review__giveup", { timeout: 30000 });
  assert.match(await page.locator(".chat-review__giveup").innerText(), /não conseguiu corrigir/);
  assert.equal((await page.evaluate(() => window.__sent)).length, 2, "one automatic request per answer, no more");
  assert.deepEqual(await ids(page), before);
  await page.close();
});
