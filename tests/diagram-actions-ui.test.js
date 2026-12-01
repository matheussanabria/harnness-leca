// EP-21.14: the action panel in a real browser, against the real server (CP-10 and the single undo history). A sequence
// and an ER diagram are built using only the panel: no code is typed except to prove that hand edits keep working.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const ROOT = path.join(__dirname, "..");
const DIST = path.join(ROOT, "ui/public/dist/islands");
const BUILT = fs.existsSync(DIST) && fs.readdirSync(DIST).some((f) => f.startsWith("canvas-diagram-"));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-actions-e2e-"));
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
const SLUG = "e2e-painel";
process.env.HARNESS_PROJECTS_DIR = path.join(TMP, "projects");
fs.mkdirSync(path.join(TMP, "projects", SLUG), { recursive: true });

const SLOW = { timeout: 120000 };
const HEADER = { sequence: "sequenceDiagram", er: "erDiagram", flowchart: "flowchart TD" };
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

const text = (page) => page.locator(EDITOR).inputValue();

async function create(template) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/diagramas?p=${SLUG}`);
  await page.waitForSelector("[data-canvas-create]", { timeout: 60000 });
  await page.click("[data-canvas-create]");
  await page.click(`[data-canvas-template="${template}"]`);
  await page.waitForSelector(EDITOR, { timeout: 60000 });
  // The page may already show the previous diagram: wait until the editor holds the new one.
  await eventually(() => text(page), (v) => v.includes(HEADER[template]), `the new ${template} diagram did not open`);
  return { page, errors };
}

const open = (page, id) => page.click(`[data-action="${id}"]`);
const field = (page, id, name) => page.locator(`#action-${id.replace(".", "\\.")}-${name.replace(".", "\\.")}`);
const run = (page) => page.click(".action-form__run");
const valid = (page) => eventually(() => page.locator(".diagram-errbox").innerText(), (t) => t.includes("Sintaxe válida"), "the diagram is not valid");

test("CP-10 a sequence diagram built only with the panel: code appears, is highlighted and explained, and is saved", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page, errors } = await create("sequence");
  assert.equal(await page.locator(".action-item").count(), 4);
  const before = await text(page);

  await open(page, "sequence.participant");
  await field(page, "sequence.participant", "name").fill("Servidor de autenticação");
  await run(page);
  await eventually(() => text(page), (v) => v.includes("participant ServidorDeAutenticacao as Servidor de autenticação"), "the participant was not written");
  assert.equal(await page.locator(".diagram-editor__mark--on").count(), 1, "the written line is highlighted");
  assert.equal(await page.locator(".diagram-editor__line--new").count(), 1);
  assert.match(await page.locator(".action-explain p").innerText(), /declara Servidor de autenticação como um participante/);
  assert.equal(await field(page, "sequence.participant", "name").inputValue(), "", "the form is ready for the next one");
  const [side, code, drawing] = await Promise.all([".action-panel", ".diagram-editor__source", ".diagram-editor__split > :last-child"].map((s) => page.locator(s).boundingBox()));
  assert.ok(side.x + side.width <= code.x + 1 && code.x + code.width <= drawing.x + 1, "panel, code and drawing sit side by side on a wide editor");
  assert.ok(Math.abs(side.y - drawing.y) < 2, "on the same row");
  await page.setViewportSize({ width: 1250, height: 900 });
  const [narrowSide, narrowCode, below] = await Promise.all([".action-panel", ".diagram-editor__source", ".diagram-editor__split > :last-child"].map((s) => page.locator(s).boundingBox()));
  assert.ok(Math.abs(narrowSide.y - narrowCode.y) < 2 && below.y >= narrowCode.y + narrowCode.height - 1, "on a narrow editor the drawing goes below");
  await page.setViewportSize({ width: 1600, height: 900 });

  await open(page, "sequence.message");
  await field(page, "sequence.message", "from").selectOption("Cliente");
  await field(page, "sequence.message", "to").selectOption("ServidorDeAutenticacao");
  await field(page, "sequence.message", "label").fill("Pede o token (login); aguarda");
  await field(page, "sequence.message", "label").press("Enter");
  await eventually(() => text(page), (v) => v.includes("Cliente->>ServidorDeAutenticacao: Pede o token (login)#59; aguarda"), "Enter did not add the message");
  assert.equal(await field(page, "sequence.message", "to").inputValue(), "ServidorDeAutenticacao", "the chosen participants stay for the next message");
  await valid(page);

  await open(page, "sequence.block");
  await field(page, "sequence.block", "label").fill("Tentar 3 vezes");
  await run(page);
  await eventually(() => text(page), (v) => v.includes("loop Tentar 3 vezes"), "the block was not written");
  await valid(page);
  assert.ok((await text(page)).startsWith(before.split("\n")[0]));
  await page.waitForSelector(".diagram-preview svg");

  const final = await text(page);
  await page.waitForSelector('.diagram-status:has-text("Salvo")', { timeout: 30000 });
  await wait(1500);
  await page.reload();
  await page.waitForSelector(EDITOR, { timeout: 60000 });
  assert.equal(await text(page), final, "what the panel wrote is saved");
  assert.deepEqual(errors, []);
  await page.close();
});

test("CP-10 an ER diagram built with the panel, with questions in plain language", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page, errors } = await create("er");
  assert.equal(await page.locator(".action-item").count(), 3);

  await open(page, "er.entity");
  await field(page, "er.entity", "name").fill("Ordem de serviço");
  await field(page, "er.entity", "attributes").fill("int id PK\nstring descrição");
  await run(page);
  await eventually(() => text(page), (v) => v.includes('"Ordem de serviço" {') && v.includes("string descricao"), "the entity was not written");

  await open(page, "er.relationship");
  await field(page, "er.relationship", "from").selectOption("PEDIDO");
  await field(page, "er.relationship", "to").selectOption("Ordem de serviço");
  assert.match(await page.locator('label[for="action-er.relationship-perFrom"]').innerText(), /Quantos Ordem de serviço cada PEDIDO pode ter\?/);
  await field(page, "er.relationship", "label").fill("gera (se houver defeito)");
  await run(page);
  await eventually(() => text(page), (v) => v.includes('PEDIDO ||--o{ "Ordem de serviço" : "gera (se houver defeito)"'), "the relationship was not written");
  await valid(page);

  await run(page);
  assert.match(await page.locator(".action-form__error").innerText(), /O que a relação significa|Digite o que/);
  assert.deepEqual(errors, []);
  await page.close();
});

test("CP-08 one undo history: Ctrl+Z and the button undo one action at a time, and typing by hand keeps working", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page } = await create("sequence");
  const original = await text(page);
  await open(page, "sequence.participant");
  await field(page, "sequence.participant", "name").fill("Fatura");
  await run(page);
  const afterFirst = await eventually(() => text(page), (v) => v.includes("participant Fatura"), "first action");
  await field(page, "sequence.participant", "name").fill("Banco");
  await run(page);
  await eventually(() => text(page), (v) => v.includes("participant Banco"), "second action");

  await page.keyboard.press("Control+z");
  await eventually(() => text(page), (v) => v === afterFirst, "one Ctrl+Z must undo only the last action");
  await page.keyboard.press("Control+z");
  await eventually(() => text(page), (v) => v === original, "the second Ctrl+Z undoes the first action");

  await field(page, "sequence.participant", "name").fill("Fila");
  await run(page);
  await eventually(() => text(page), (v) => v.includes("participant Fila"), "third action");
  await page.click('.action-explain button:has-text("Desfazer")');
  await eventually(() => text(page), (v) => v === original, "the button undoes the action");
  assert.equal(await page.locator(".action-explain").count(), 0);

  await page.locator(EDITOR).click();
  await page.keyboard.press("Control+y");
  await eventually(() => text(page), (v) => v.includes("participant Fila"), "Ctrl+Y redoes it");
  await page.keyboard.press("Control+z");
  await eventually(() => text(page), (v) => v === original, "and Ctrl+Z undoes it again");

  // Typed by hand: the forms read the new name, a whole burst of typing is one step, and a form field keeps its own undo.
  await page.keyboard.press("Control+End");
  await page.keyboard.type("  Cliente->>Gateway: paga\n");
  const typed = await eventually(() => text(page), (v) => v.includes("Gateway: paga"), "typing");
  await open(page, "sequence.message");
  const options = await field(page, "sequence.message", "to").locator("option").allInnerTexts();
  assert.ok(options.includes("Gateway"), `the hand-written participant is offered: ${options}`);
  await field(page, "sequence.message", "label").click();
  await page.keyboard.type("abc");
  await page.keyboard.press("Control+z");
  await wait(300);
  assert.equal(await text(page), typed, "Ctrl+Z inside a form field does not touch the diagram");
  await page.locator(EDITOR).click();
  await page.keyboard.press("Control+z");
  await eventually(() => text(page), (v) => v === original, "one Ctrl+Z undoes the whole burst of typing");
  await page.close();
});

test("CP-09 no panel for other types, and it is locked while a chat change is under review", SLOW, async (t) => {
  if (skip()) return t.skip(skip());
  const { page } = await create("flowchart");
  assert.equal(await page.locator(".action-panel").count(), 0);
  await page.close();

  const er = (await create("er")).page;
  await er.evaluate(async () => {
    window.__bridge = await import("/js/modules/canvas-chat-bridge.js");
  });
  await eventually(() => er.evaluate(() => window.__bridge.wrapCanvasPrompt("x") !== "x"), Boolean, "no state for the chat");
  await open(er, "er.entity");
  await er.evaluate(() => window.__bridge.applyCanvasReply('<diagram mode="append">\n  PRODUTO ||--o{ ITEM : tem\n</diagram>'));
  await er.waitForSelector(".chat-review", { timeout: 30000 });
  assert.equal(await er.locator(".action-form__run").isDisabled(), true);
  await er.close();
});

test("CP-08 the editor history groups typing, keeps actions apart, undoes, redoes and is bounded", async () => {
  const { createTextHistory, record, undoText, redoText, HISTORY_CAP, TYPING_GAP_MS } = await import(
    pathToFileURL(path.join(ROOT, "ui/web/src/features/diagram/textHistory.ts")).href
  );
  let h = createTextHistory("a");
  assert.equal(record(h, "a", "type", 1), h, "the same text records nothing");
  h = record(h, "ab", "type", 1000);
  h = record(h, "abc", "type", 1000 + TYPING_GAP_MS - 1);
  assert.deepEqual(h.past, ["a"], "keystrokes close together are one step");
  h = record(h, "abcd", "type", 10000);
  assert.deepEqual(h.past, ["a", "abc"], "a pause starts a new step");
  h = record(h, "abcd+action", "step", 10001);
  h = record(h, "abcd+action2", "step", 10002);
  assert.equal(h.past.length, 4, "actions are never grouped, with each other or with typing");
  h = record(h, "abcd+action2x", "type", 10003);
  assert.equal(h.past.length, 5, "typing right after an action is its own step");
  h = undoText(undoText(h));
  assert.equal(h.present, "abcd+action");
  assert.equal(redoText(h).present, "abcd+action2");
  const typedAfterUndo = record(h, "new", "type", 10004);
  assert.deepEqual(typedAfterUndo.future, [], "a new change drops the redo");
  assert.equal(typedAfterUndo.past.at(-1), "abcd+action", "and typing after an undo is not grouped into the past");
  const empty = createTextHistory("x");
  assert.equal(undoText(empty), empty);
  assert.equal(redoText(empty), empty);
  let long = createTextHistory("0");
  for (let i = 1; i <= HISTORY_CAP + 50; i += 1) long = record(long, String(i), "step", i);
  assert.equal(long.past.length, HISTORY_CAP);
});
