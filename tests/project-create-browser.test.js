// EP-22.07: creating a project from the three screens, on a temporary harness root. Skipped without a browser.
// HARNESS_CAPTURE_DIR saves screenshots.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.join(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-create-e2e-"));
const PROJECTS = path.join(TMP, "projects");
process.env.HARNESS_ROOT = TMP;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
fs.mkdirSync(path.join(TMP, "global"), { recursive: true });
fs.copyFileSync(path.join(REPO, "global", "project-taxonomy.json"), path.join(TMP, "global", "project-taxonomy.json"));
fs.mkdirSync(path.join(PROJECTS, "alpha-inicial", "chats"), { recursive: true });
fs.writeFileSync(path.join(PROJECTS, ".active"), "alpha-inicial\n");

let server;
let browser;
let base;

test.before(async () => {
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
  server?.closeAllConnections();
  server?.close();
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* Windows may hold a handle */ }
});

async function openPage(t, url) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}${url}`);
  return { page, errors };
}
const capture = async (page, name) => {
  if (process.env.HARNESS_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.HARNESS_CAPTURE_DIR, `${name}.png`) });
};
const exists = (slug) => fs.existsSync(path.join(PROJECTS, slug, "scrum.json"));

async function submit(page, expectedName, shot) {
  await page.waitForSelector("dialog.pc-dialog[open] .pc-radio >> nth=1");
  assert.equal(await page.inputValue("#pc-name"), expectedName);
  if (shot) await capture(page, shot);
  await page.click('dialog.pc-dialog button[type="submit"]');
  await page.waitForSelector("dialog.pc-dialog", { state: "detached" });
}

test("CP-02: the Projetos tab offers to create what the search did not find", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page, errors } = await openPage(t, "/projetos?p=alpha-inicial");
  await page.waitForSelector("#pjList .pj-name");
  await page.fill("#pjSearch", "Loja Nova");
  await capture(page, "projetos-sem-resultado");
  await page.click('[data-action="create-query"]');
  await submit(page, "Loja Nova", "projetos-dialogo");
  await page.waitForFunction(() => /loja-nova criado e selecionado/.test(document.querySelector("#pjNotice")?.textContent || ""));
  assert.ok(exists("loja-nova"));
  assert.equal(fs.readFileSync(path.join(PROJECTS, ".active"), "utf8").trim(), "loja-nova");

  await page.click("#pjNew");
  await page.fill("#pc-name", "loja nova");
  await page.click('dialog.pc-dialog button[type="submit"]');
  await page.waitForFunction(() => /Já existe/.test(document.querySelector("#pc-error")?.textContent || ""));
  assert.deepEqual(errors, []);
});

test("CP-02: Ctrl+K creates the missing project and switches to it", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page, errors } = await openPage(t, "/projetos?p=alpha-inicial");
  await page.waitForSelector("#pjList .pj-name");
  await page.waitForSelector(".hp-trigger");
  await page.click(".hp-trigger");
  await page.waitForSelector(".hp-dialog[open] .hp-chips");
  await page.keyboard.type("Pelo Atalho");
  await capture(page, "atalho-sem-resultado");
  await page.keyboard.press("Enter");
  await submit(page, "Pelo Atalho");
  await page.waitForFunction(() => document.querySelector(".hp-trigger__name")?.textContent?.trim() === "pelo-atalho");
  assert.ok(exists("pelo-atalho"));
  assert.deepEqual(errors, []);
});

test("CP-02: the launcher picker creates the missing project and selects it", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  if (!fs.existsSync(path.join(REPO, "ui", "public", "dist"))) return t.skip("islands not built");
  const { page, errors } = await openPage(t, "/funcionalidades");
  await page.click(".launcher-picker .launcher-btn");
  await capture(page, "funcionalidades-seletor");
  await page.fill(".launcher-pop input", "Da Tela Inicial");
  await capture(page, "funcionalidades-sem-resultado");
  await page.click(".launcher-create");
  await submit(page, "Da Tela Inicial");
  await page.waitForFunction(() => document.querySelector(".launcher-picker .launcher-btn__label")?.textContent === "da-tela-inicial");
  assert.ok(exists("da-tela-inicial"));
  assert.deepEqual(errors, []);
});
