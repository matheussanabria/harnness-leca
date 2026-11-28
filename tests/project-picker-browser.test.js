// EP-22.04: the picker in a real browser, on a temporary harness root (real projects are never touched).
// Skipped without Chrome. HARNESS_CAPTURE_DIR saves screenshots of the panel.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const REPO = path.join(__dirname, "..");
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "harness-picker-e2e-"));
const PROJECTS = path.join(TMP, "projects");
process.env.HARNESS_ROOT = TMP;
process.env.HARNESS_PROJECTS_DIR = PROJECTS;
process.env.HARNESS_DB_PATH = path.join(TMP, "h.sqlite");
fs.mkdirSync(path.join(TMP, "global"), { recursive: true });
fs.copyFileSync(path.join(REPO, "global", "project-taxonomy.json"), path.join(TMP, "global", "project-taxonomy.json"));
const SEED = {
  "alpha-inicial": { category: "trabalho" },
  "meus-treinos": { category: "pessoal", tags: ["treino", "saúde"], pinned: true },
  "conversor-relatorio-maquininhas-meu": { category: "negocios", tags: ["relatorio"] },
  "plataforma": { category: "plataforma-ia" },
};
for (const [slug, meta] of Object.entries(SEED)) {
  fs.mkdirSync(path.join(PROJECTS, slug, "chats"), { recursive: true });
  fs.writeFileSync(path.join(PROJECTS, slug, "project-meta.json"), JSON.stringify({ schema: 1, tags: [], pinned: false, archived: false, updatedAt: null, ...meta }));
}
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

async function openPage(t, { url = "/?p=alpha-inicial", width = 1440, height = 900, before } = {}) {
  const context = await browser.newContext({ viewport: { width, height } });
  t.after(() => context.close());
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  if (before) await before(page);
  await page.goto(`${base}${url}`);
  await page.waitForSelector(".hp-trigger");
  await page.waitForFunction(() => /alpha-inicial|meus-treinos/.test(document.querySelector(".hp-trigger__name")?.textContent || ""));
  return { page, errors };
}
const trigger = (page) => page.textContent(".hp-trigger__name").then((s) => s.trim());
const isOpen = (page) => page.evaluate(() => Boolean(document.querySelector(".hp-dialog")?.open));
const ready = (page) => page.waitForSelector(".hp-dialog[open] .hp-chips");
const capture = async (page, name) => {
  if (process.env.HARNESS_CAPTURE_DIR) await page.screenshot({ path: path.join(process.env.HARNESS_CAPTURE_DIR, `${name}.png`) });
};

test("CP-11: Ctrl+K, type, Enter switches the project with the keyboard only", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page, errors } = await openPage(t);
  assert.equal(await trigger(page), "alpha-inicial");
  assert.equal(await page.isVisible("#sel"), false, "the select stays hidden behind the picker");
  const started = Date.now();
  await page.keyboard.press("Control+k");
  await ready(page);
  await page.keyboard.type("tre");
  assert.equal(await page.locator(".hp-option").count(), 1);
  assert.equal(await page.textContent(".hp-option mark"), "tre");
  assert.equal(await page.textContent(".hp-count"), "1 projeto");
  assert.equal(await page.getAttribute(".hp-input", "aria-activedescendant"), "hp-opt-0");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("p") === "meus-treinos");
  const elapsed = Date.now() - started;
  t.diagnostic(`switch by keyboard: ${elapsed} ms`);
  assert.ok(elapsed < 5000);
  assert.equal(await isOpen(page), false);
  assert.equal(await trigger(page), "meus-treinos");
  assert.equal(fs.readFileSync(path.join(PROJECTS, ".active"), "utf8").trim(), "meus-treinos");
  assert.deepEqual(errors, []);
});

test("CP-12: arrows, chips and Esc; focus returns to the button; editors keep Ctrl+K", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page } = await openPage(t);
  await page.keyboard.press("/");
  await ready(page);
  const first = await page.getAttribute(".hp-option.is-active", "id");
  await page.keyboard.press("ArrowDown");
  assert.notEqual(await page.getAttribute(".hp-option.is-active", "id"), first);
  await page.click('.hp-chip[data-category="negocios"]');
  assert.deepEqual(await page.locator(".hp-option__name").allTextContents(), ["conversor-relatorio-maquininhas-meu"]);
  for (let i = 0; i < 12; i += 1) await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest(".hp-dialog") || document.activeElement === document.body)), true, "focus does not reach the page behind");
  await page.keyboard.press("Escape");
  assert.equal(await isOpen(page), false);
  assert.equal(await page.evaluate(() => document.activeElement.className), "hp-trigger");
  await page.evaluate(() => {
    const editor = document.createElement("textarea");
    editor.className = "source-editor";
    document.body.append(editor);
    editor.focus();
  });
  await page.keyboard.press("Control+k");
  await page.keyboard.press("/");
  assert.equal(await isOpen(page), false, "the Studio editor keeps both keys");
});

test("CP-13: unsaved changes show the shared dialog; cancel keeps the project and discard switches", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page } = await openPage(t);
  await page.evaluate(async () => {
    const { unsavedChanges } = await import("/js/shared/unsaved-changes.js");
    unsavedChanges.mark("e2e:file", { label: "arquivo-pendente.js", projectSlug: "alpha-inicial" });
  });
  const pick = async () => {
    await page.keyboard.press("Control+k");
    await ready(page);
    await page.click('.hp-option[data-slug="plataforma"]');
    await page.waitForSelector("dialog.unsaved-dialog[open]");
  };
  await pick();
  assert.match(await page.textContent("dialog.unsaved-dialog"), /arquivo-pendente\.js/);
  const button = await page.locator("dialog.unsaved-dialog button").first().boundingBox();
  assert.ok(button.height >= 44, "the dialog is styled: 44 px buttons");
  await capture(page, "troca-bloqueada-1440");
  await page.click("dialog.unsaved-dialog button:has-text('Cancelar')");
  await page.waitForFunction(() => !document.querySelector("dialog.unsaved-dialog"));
  assert.equal(await trigger(page), "alpha-inicial");
  await pick();
  await page.click("dialog.unsaved-dialog button:has-text('Descartar')");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("p") === "plataforma");
  assert.equal(await page.textContent(".hp-trigger__name"), "plataforma");
});

test("CP-14: without the API the list still works and retry brings categories back", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  let broken = true;
  const { page } = await openPage(t, {
    before: (p) => p.route("**/api/projects", (route) => (broken ? route.fulfill({ status: 500, body: "{}" }) : route.continue())),
  });
  await page.keyboard.press("Control+k");
  await page.waitForSelector('.hp-dialog [data-action="retry"]');
  assert.equal(await page.locator(".hp-chips").count(), 0);
  assert.ok((await page.locator(".hp-option").count()) >= 4);
  await capture(page, "erro-modo-reduzido-1440");
  broken = false;
  await page.click('.hp-dialog [data-action="retry"]');
  await ready(page);
  assert.equal(await page.locator('.hp-dialog [data-action="retry"]').count(), 0);
});

for (const width of [1440, 768, 390, 320]) {
  test(`CP-15: the panel fits ${width} px without horizontal scroll`, { timeout: 120000 }, async (t) => {
    if (!browser) return t.skip("no browser available");
    const { page } = await openPage(t, { width, height: 800 });
    await capture(page, `fechado-${width}`);
    const shown = await page.evaluate(() => {
      const el = document.querySelector(".hp-trigger__name");
      const initial = document.querySelector(".hp-trigger .hp-initial");
      return {
        width: Math.round(el.getBoundingClientRect().width), whole: el.scrollWidth <= el.clientWidth,
        rail: Boolean(el.closest(".is-rail")), initial: initial.getClientRects().length ? initial.textContent : "",
      };
    });
    t.diagnostic(`${width}px: button name ${shown.width} px, whole name ${shown.whole}, rail ${shown.rail}`);
    if (shown.rail) { // side menu rail (761 to 1099 px): the initial shows and the name stays for screen readers
      assert.equal(shown.initial, "A");
      assert.equal(await page.getByRole("button", { name: /alpha-inicial/ }).count(), 1);
    } else assert.ok(shown.whole || shown.width >= 70, `the button shows the project name (${shown.width} px)`);
    await page.click(".hp-trigger");
    await ready(page);
    const size = await page.evaluate(() => {
      const dialog = document.querySelector(".hp-dialog");
      const body = dialog.querySelector(".hp-body");
      const box = dialog.getBoundingClientRect();
      const smallest = Math.min(...[...dialog.querySelectorAll(".hp-option, .hp-chip")].map((el) => el.getBoundingClientRect().height));
      return { left: box.left, right: box.right, width: box.width, overflow: Math.max(dialog.scrollWidth - dialog.clientWidth, body.scrollWidth - body.clientWidth), smallest, page: document.documentElement.scrollWidth };
    });
    t.diagnostic(`${width}px: dialog ${Math.round(size.width)}px, overflow ${size.overflow}px, smallest target ${Math.round(size.smallest)}px, page scrollWidth ${size.page}px`);
    assert.ok(size.left >= 0 && size.right <= width + 0.5);
    assert.ok(size.overflow <= 0);
    if (width < 640) {
      assert.equal(Math.round(size.width), width, "full screen");
      assert.ok(size.smallest >= 44, "44 px targets");
    }
    await capture(page, `aberto-${width}`);
    await page.keyboard.type("tre");
    await capture(page, `busca-${width}`);
  });
}

test("CP-16: in the office Ctrl+K opens, typed keys stay in the panel and the project switches", { timeout: 180000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page, errors } = await openPage(t, { url: "/escritorio?p=alpha-inicial" });
  await page.keyboard.press("Control+k");
  await ready(page);
  await page.evaluate(() => {
    window.leaked = [];
    window.addEventListener("keydown", (event) => window.leaked.push(event.key));
  });
  await page.keyboard.type("meus");
  await page.click('.hp-chip[data-category="pessoal"]');
  await page.keyboard.press("m");
  assert.deepEqual(await page.evaluate(() => window.leaked), [], "no key reaches the office shortcuts");
  assert.equal(await page.isVisible("#topProjectIcon"), false, "one folder icon only");
  await capture(page, "escritorio-aberto-1440");
  await page.focus(".hp-input");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector("#projectSelect").value === "meus-treinos");
  await page.waitForFunction(() => document.querySelector(".hp-trigger__name").textContent === "meus-treinos");
  t.diagnostic(`office page errors: ${errors.join(" | ") || "none"}`);
});

test("CP-19: the real Studio source editor keeps Ctrl+K, and so does a click on the canvas stage", { timeout: 120000 }, async (t) => {
  if (!browser) return t.skip("no browser available");
  const { page, errors } = await openPage(t);
  await page.click("#btnToggleStudio");
  await page.click("#btnViewSource");
  await page.waitForSelector("#studioSourceEditor", { state: "attached" });
  await page.evaluate(() => { // what opening a file does: show the code shell instead of the empty state
    document.getElementById("studioSourceCodeShell").hidden = false;
    document.getElementById("studioSourceEmpty").style.display = "none";
  });
  await page.waitForSelector("#studioSourceEditor", { state: "visible" });
  await page.focus("#studioSourceEditor");
  await page.keyboard.press("Control+k");
  await page.keyboard.press("/");
  assert.equal(await isOpen(page), false, "typing in the real source editor");
  await page.evaluate(() => {
    document.activeElement.blur();
    const stage = document.createElement("div");
    stage.id = "canvasStage";
    stage.style.cssText = "position:fixed;left:0;bottom:0;width:200px;height:120px;z-index:2147483647";
    document.body.append(stage);
  });
  await page.mouse.click(60, 860);
  await page.keyboard.press("Control+k");
  assert.equal(await isOpen(page), false, "the last click was on the canvas, which takes no focus");
  await page.evaluate(() => {
    const outside = document.createElement("div");
    outside.style.cssText = "position:fixed;right:0;bottom:0;width:200px;height:120px;z-index:2147483647";
    document.body.append(outside);
  });
  await page.mouse.click(1380, 860);
  await page.keyboard.press("Control+k");
  assert.equal(await isOpen(page), true, "a click outside gives the shortcut back");
  assert.deepEqual(errors, []);
});
