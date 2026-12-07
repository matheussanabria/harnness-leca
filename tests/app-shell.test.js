// EP-22 side menu: pure rules and markup. docs/features/menu-lateral/02-bdd.feature; the browser files cover the rest.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

const pub = path.join(__dirname, "..", "ui", "public");
const load = (name) => import(pathToFileURL(path.join(pub, "js", "shared", name)).href);
const EMOJI = /[\u{1F300}-\u{1FAFF}☀-➿]/u;

test("CP-01: width and height choose the mode", async () => {
  const { shellMode, shellView } = await load("app-shell-model.js");
  const mode = (width, height = 900) => shellMode({ width, height });
  assert.equal(mode(1440), "desktop");
  assert.equal(mode(1100), "desktop");
  assert.equal(mode(1099), "tablet");
  assert.equal(mode(761), "tablet");
  assert.equal(mode(760), "phone");
  assert.equal(mode(320), "phone");
  assert.equal(mode(568, 320), "landscape");
  assert.equal(mode(844, 390), "landscape");
  assert.equal(mode(1200, 500), "landscape");
  assert.equal(mode(320, 480), "phone", "a short upright phone keeps the top bar");
  assert.equal(mode(1200, 501), "desktop");
  const view = (m, collapsed = false, open = false) => shellView({ mode: m, collapsed, open });
  assert.deepEqual([view("desktop").layout, view("desktop").rail], ["full", false]);
  assert.deepEqual([view("desktop", true).layout, view("desktop", true).rail], ["rail", true]);
  for (const m of ["tablet", "landscape"]) {
    assert.deepEqual([view(m).layout, view(m).rail], ["rail", true]);
    const open = view(m, false, true);
    assert.deepEqual([open.layout, open.rail, open.open], ["rail", false, true], "the full menu covers the page, the room stays");
    assert.equal(open.toggle.label, "Fechar menu");
  }
  assert.equal(view("phone").layout, "bar");
  assert.equal(view("phone", true, true).rail, false, "the drawer is never a rail");
  assert.equal(view("desktop", false, true).open, false, "no menu over the page on desktop");
  assert.deepEqual([view("desktop").toggle.label, view("desktop", true).toggle.label, view("tablet").toggle.label], ["Recolher menu", "Expandir menu", "Abrir menu completo"]);
});

test("CP-02: the collapsed choice is stored in the browser and survives blocked storage", async () => {
  const { COLLAPSED_KEY, readCollapsed, writeCollapsed } = await load("app-shell-model.js");
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  assert.equal(readCollapsed(storage), false);
  writeCollapsed(storage, true);
  assert.equal(data.get(COLLAPSED_KEY), "1");
  assert.equal(readCollapsed(storage), true);
  writeCollapsed(storage, false);
  assert.equal(readCollapsed(storage), false);
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  assert.equal(readCollapsed(blocked), false);
  assert.doesNotThrow(() => writeCollapsed(blocked, true));
  assert.equal(readCollapsed(null), false);
});

test("CP-03: brand, project, panels, screen actions and engines, with one current item and no emoji", async () => {
  const { renderShell, renderEngineDots } = await load("app-shell-view.js");
  const { NAV_ITEMS } = await load("app-header.js");
  const html = renderShell({ current: "consumo", hasActions: true });
  for (const item of NAV_ITEMS) assert.ok(html.includes(`href="${item.href}"`), item.href);
  assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
  for (const part of ["app-brand", "sb-project", "Painéis", "Nesta tela", "sb-foot", "sb-open", "sb-talk", "sb-veil"]) assert.ok(html.includes(part), part);
  assert.ok(!renderShell({ current: "diario" }).includes("Nesta tela"), "no empty section");
  assert.match(html, /fa-bars/);
  assert.ok(!EMOJI.test(html), "no emojis");
  const dots = renderEngineDots([{ state: "active", title: "Claude: 1 ativo" }, { state: "idle", title: "Gemini: ocioso" }]);
  assert.match(dots.dots, /sb-dot--active[\s\S]*sb-dot--idle/);
  assert.equal(dots.label, "Claude: 1 ativo. Gemini: ocioso", "the state is said in words, not only in colour");
});

test("CP-11: screens without a project list offer the same projects as Home and open Home on the choice", async () => {
  const { projectChoices, activeChoice, homeUrl } = await load("app-shell-project.js");
  const state = { projects: ["alfa", "beta"], active: "beta", personal: { slug: "_pessoal", titulo: "Sem projeto" } };
  assert.deepEqual(projectChoices(state).map((c) => c.value), ["alfa", "beta", "_pessoal"]);
  assert.equal(activeChoice(state), "beta");
  assert.equal(activeChoice(state, { stored: "ALFA" }), "alfa");
  assert.equal(activeChoice(state, { url: "_pessoal", stored: "alfa" }), "_pessoal");
  assert.equal(activeChoice(state, { url: "removed" }), "beta");
  assert.equal(activeChoice({ projects: [] }), "");
  assert.equal(homeUrl("a b&c"), "/?p=a%20b%26c");
});

test("CP-08: Tab goes round inside the open menu", async () => {
  const { trapIndex } = await load("app-shell-overlay.js");
  assert.equal(trapIndex(0, 3, false), 1);
  assert.equal(trapIndex(2, 3, false), 0);
  assert.equal(trapIndex(0, 3, true), 2);
  assert.equal(trapIndex(-1, 3, false), 0);
  assert.equal(trapIndex(-1, 3, true), 2);
  assert.equal(trapIndex(0, 0, false), -1);
});

test("CP-04: every page with the standard header opts into the side menu, except the Office", () => {
  const pages = ["index", "overview", "diario", "conversas", "consumo", "catalogo", "deploy", "launcher", "video", "projetos", "agentes", "negocios"];
  const withHeader = fs.readdirSync(pub).filter((n) => n.endsWith(".html") && /data-app-header/.test(fs.readFileSync(path.join(pub, n), "utf8")));
  assert.deepEqual(withHeader.sort(), [...pages, "office"].map((n) => `${n}.html`).sort());
  for (const page of pages) {
    const html = fs.readFileSync(path.join(pub, `${page}.html`), "utf8");
    assert.match(html, /<header[^>]*data-app-header[^>]*data-app-shell/, page);
    for (const css of ["app-header.css", "app-shell.css", "project-picker.css"]) assert.ok(html.includes(`/css/${css}`), `${page}: ${css}`);
  }
  assert.ok(!/data-app-shell/.test(fs.readFileSync(path.join(pub, "office.html"), "utf8")), "the Office keeps its header");
  assert.match(fs.readFileSync(path.join(pub, "index.html"), "utf8"), /data-shell-primary[^>]*openInteractiveChat/);
  assert.match(fs.readFileSync(path.join(pub, "launcher.html"), "utf8"), /data-own-ctrlk/);
});

test("side menu files stay small and use FontAwesome only", () => {
  const files = ["js/shared/app-shell.js", "js/shared/app-shell-model.js", "js/shared/app-shell-view.js", "js/shared/app-shell-overlay.js", "js/shared/app-shell-project.js", "css/app-shell.css", "css/app-shell-modes.css"];
  for (const file of files) {
    const text = fs.readFileSync(path.join(pub, file), "utf8");
    assert.ok(text.split("\n").length < 250, `${file} is too long`);
    assert.ok(!EMOJI.test(text), `${file} has an emoji`);
  }
});
