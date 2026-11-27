// EP-21.05: the diagram chat in a real browser, against the real server (CP-05 to CP-09). There is no model in a test, so
// the answers are fed to the REAL legacy bridge (`applyCanvasReply`, the module instance the app itself uses) in the
// format a model uses; what is checked is everything after it: the review, the repair request and the undo.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-diagram-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-diagram-chat-e2e-"));
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
const SLUG = "e2e-chat-diagrama";
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

const SLOW = { timeout: 120000 };
const EDITOR = ".diagram-editor__text";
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

/** Opens the Diagramas tab, creates an ER diagram and waits until the legacy bridge has its state. */
async function openEr() {
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.click('[data-canvas-template="er"]');
  await page.waitForSelector(EDITOR, { timeout: 60000 });
  await page.evaluate(async () => {
    const bridge = await import("/js/modules/canvas-chat-bridge.js");
    window.__bridge = bridge;
    window.__sent = [];
    window.sendChatMessage = (...args) => window.__sent.push(args);
    window.__events = [];
    window.addEventListener("harness:chat-send", (event) => window.__events.push(event.detail));
  });
  await eventually(() => page.evaluate(() => window.__bridge.wrapCanvasPrompt("x") !== "x"), Boolean, "the island did not publish its state to the chat");
  return page;
}

const reply = (page, text) => page.evaluate((answer) => window.__bridge.applyCanvasReply(answer), text);
const text = (page) => page.locator(EDITOR).inputValue();
const ADD = 'Acrescentei PRODUTO e o liguei a ITEM.\n<diagram mode="append">\n  PRODUTO ||--o{ ITEM : "compõe"\n</diagram>';
const BAD = 'Liguei PEDIDO a FRETE.\n<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ??? FRETE\n</diagram>';
const FIXED = 'Corrigi a linha 3: faltava a cardinalidade.\n<diagram mode="replace">\nerDiagram\n  CLIENTE ||--o{ PEDIDO : faz\n  PEDIDO ||--o| FRETE : "usa"\n</diagram>';

test("CP-03 CP-05 the chat sees the open diagram, and an answer opens a review that changes nothing", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  const prompt = await page.evaluate(() => window.__bridge.wrapCanvasPrompt("acrescente PRODUTO"));
  assert.match(prompt, /<diagram mode="replace">/, "the chat got the diagram rules");
  assert.match(prompt, /Diagrama atual "[^"]+":\nerDiagram/, "and the open diagram");
  const before = await text(page);

  await reply(page, ADD);
  await page.waitForSelector(".chat-review", { timeout: 30000 });
  assert.match(await page.locator(".chat-review__say").innerText(), /Acrescentei PRODUTO e o liguei a ITEM\./);
  assert.match(await page.locator(".chat-review__counts").innerText(), /\+1\s+.0\s+linhas/);
  assert.match(await page.locator(".chat-review__row--add").innerText(), /PRODUTO \|\|--o\{ ITEM : "compõe"/);
  assert.equal(await page.locator(EDITOR).evaluate((el) => el.readOnly), true, "the code is visible but locked while the person decides");
  assert.equal(await text(page), before, "nothing changed yet");

  await page.click('[role="tab"]:has-text("Como ficaria")');
  await eventually(() => page.evaluate(() => document.querySelector(".chat-review__preview svg")?.textContent.includes("PRODUTO") ?? false), Boolean, "the after-preview did not draw PRODUTO");
  await page.click('[role="tab"]:has-text("Atual")');
  assert.equal(await page.evaluate(() => document.querySelector(".chat-review__preview svg")?.textContent.includes("PRODUTO") ?? false), false, "the current preview does not have it");
  await page.close();
});

test("CP-06 discard keeps the diagram; accept is one undo step, saved, and Ctrl+Z puts it back", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  const before = await text(page);
  await reply(page, ADD);
  await page.waitForSelector(".chat-review");
  await page.click('.chat-review button:has-text("Descartar")');
  await eventually(() => page.locator(".chat-review").count(), (n) => n === 0, "the review stayed open");
  assert.equal(await text(page), before, "discarding leaves the diagram untouched");
  assert.equal(await page.locator(EDITOR).evaluate((el) => el.readOnly), false);

  await reply(page, ADD);
  await page.waitForSelector(".chat-review");
  await page.click('.chat-review button:has-text("Aceitar")');
  const after = await eventually(() => text(page), (value) => value.includes("PRODUTO"), "accepting did not change the text");
  assert.equal(after, `${before.trimEnd()}\n  PRODUTO ||--o{ ITEM : "compõe"\n`);
  await page.waitForSelector(".chat-review__undo");
  await page.waitForSelector('.diagram-status:has-text("Salvo")', { timeout: 30000 });
  await wait(1500);
  await page.reload();
  await page.waitForSelector(EDITOR, { timeout: 60000 });
  assert.equal(await text(page), after, "the accepted change survives a reload");

  await page.close();
});

test("CP-06 Ctrl+Z after accepting restores the text in a single step", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  const before = await text(page);
  await reply(page, ADD);
  await page.waitForSelector(".chat-review");
  await page.click('.chat-review button:has-text("Aceitar")');
  await eventually(() => text(page), (value) => value.includes("PRODUTO"), "not applied");
  await page.keyboard.press("Control+z");
  await eventually(() => text(page), (value) => value === before, "one Ctrl+Z did not restore the original text");
  assert.equal(await page.locator(".chat-review__undo").count(), 0, "the undo banner goes away");
  await page.close();
});

test("CP-07 an invalid answer is sent back to the model once, automatically; the corrected one is marked as a repair", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  const before = await text(page);
  await reply(page, BAD);
  await page.waitForSelector(".chat-review__repairing", { timeout: 30000 });
  assert.equal(await page.locator(".chat-review").count(), 0, "an invalid answer is never offered for acceptance");
  assert.equal(await text(page), before);

  const sent = await eventually(() => page.evaluate(() => window.__sent), (list) => list.length === 1, "the repair message was not sent to the chat");
  assert.equal(sent[0][0], "studio");
  assert.match(sent[0][1].displayText, /^Correção automática: /);
  const composed = await page.evaluate(() => document.getElementById("studioChatInput")?.value ?? "");
  assert.match(composed, /não passou na validação do Mermaid/);
  assert.match(composed, /PEDIDO \?\?\? FRETE/, "the model gets the text it sent");
  assert.match(composed, /<diagram mode="replace"> contendo o diagrama COMPLETO/);

  await reply(page, FIXED);
  await page.waitForSelector(".chat-review", { timeout: 30000 });
  assert.equal(await page.locator(".chat-review__tag").innerText(), "Correção automática");
  assert.match(await page.locator(".chat-review__origin").innerText(), /primeira tentativa[\s\S]*Linha 3/i, "the first error, with its line, stays visible");
  assert.match(await page.locator(".chat-review__say").innerText(), /Corrigi a linha 3/);
  assert.equal(await page.locator(".chat-review__repairing").count(), 0);
  await page.close();
});

test("CP-08 when the repair is invalid too, the person gets a note, nothing changes and no second request is made", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  const before = await text(page);
  await reply(page, BAD);
  await page.waitForSelector(".chat-review__repairing", { timeout: 30000 });
  await reply(page, BAD.replace("???", "??"));
  await page.waitForSelector(".chat-review__giveup", { timeout: 30000 });
  assert.match(await page.locator(".chat-review__giveup").innerText(), /não conseguiu corrigir o erro/);
  assert.equal(await page.locator(".chat-review__repairing").count(), 0);
  assert.equal(await page.locator(".chat-review").count(), 0);
  assert.equal(await text(page), before, "the open diagram never changed");
  assert.equal(await page.evaluate(() => window.__sent.length), 1, "exactly one automatic request");
  await page.click('.chat-review__giveup button:has-text("Fechar")');
  await eventually(() => page.locator(".chat-review__giveup").count(), (n) => n === 0, "the note did not close");
  await page.close();
});

test("CP-09 a flow board in the same tab gets the flow rules, never the Mermaid ones", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const page = await openEr();
  await page.click("[data-canvas-create]");
  await page.click('[data-canvas-template="flow"]');
  await page.waitForSelector(".flow-editor .react-flow__node", { timeout: 60000 });
  const prompt = await eventually(() => page.evaluate(() => window.__bridge.wrapCanvasPrompt("oi")), (value) => /Fluxo atual/.test(value), "the flow did not publish its state");
  assert.match(prompt, /editor de Fluxos/);
  assert.doesNotMatch(prompt, /Mermaid|<diagram/, "a flow must not receive Mermaid rules");
  await page.close();
});