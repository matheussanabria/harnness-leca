// EP-22.05: Projetos tab. docs/features/projects-tab/02-bdd.feature. Pure markup and data flows, then one real
// browser run on a temporary harness root (skipped without Chrome). HARNESS_CAPTURE_DIR saves screenshots.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { PROJECTS, shellBrowser, capture } = require("./helpers/app-shell-browser");

const REPO = path.join(__dirname, "..");
const pub = path.join(REPO, "ui", "public");
const load = (name) => import(pathToFileURL(path.join(pub, "js", name)).href);
const EMOJI = /[\u{1F300}-\u{1FAFF}☀-➿]/u;
const TAXONOMY = [
  { id: "trabalho", label: "Trabalho", icon: "fa-solid fa-briefcase" },
  { id: "pessoal", label: "Pessoal", icon: "fa-solid fa-user" },
];
const p = (slug, extra = {}) => ({ slug, category: null, tags: [], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, invalid: false, ...extra });
const LIST = [
  p("meu-gtd", { category: "pessoal", tags: ["gtd", "obsidian", "rotina", "ia", "java"], chatCount: 14, lastChatAt: "2026-11-12T12:00:00Z", pendingReviews: 2, pinned: true }),
  p("minha-rotina", { category: "pessoal", tags: ["rotina"], chatCount: 6, lastChatAt: "2026-11-03T12:00:00Z" }),
  p("<img src=x onerror=alert(1)>", { category: "trabalho", tags: ["<b>x</b>"] }),
];
const SPEC_FILES = ["ui/public/projetos.html", "ui/public/js/projetos.js", "ui/public/js/projetos-view.js", "ui/public/js/projetos-filters.js", "ui/public/js/projetos-data.js", "ui/public/js/projetos-classify.js", "ui/public/js/projetos-classify-view.js", "ui/public/js/projetos-classify-ui.js", "ui/public/css/projetos.css"];

const ctx = shellBrowser(test);

test("CP-01: route, side menu item, screen registry and no emoji", async () => {
  const { NAV_ITEMS } = await import(pathToFileURL(path.join(pub, "js", "shared", "app-header.js")).href);
  assert.equal(NAV_ITEMS[0].id, "launcher");
  assert.deepEqual({ id: NAV_ITEMS[1].id, href: NAV_ITEMS[1].href, icon: NAV_ITEMS[1].icon, label: NAV_ITEMS[1].label }, { id: "projetos", href: "/projetos", icon: "fa-folder-tree", label: "Projetos" });
  assert.equal(NAV_ITEMS.filter((i) => i.id === "overview").length, 1, "Visão geral stays separate");
  const { getScreen } = require("../ui/server/services/screen-state/registry");
  const screen = getScreen("projetos");
  assert.equal(screen.escopo, "global");
  assert.deepEqual(screen.migraDe, []);
  assert.deepEqual(Object.keys(screen.campos).sort(), ["category", "query", "showArchived", "sortAsc", "sortField", "tags", "view"]);
  const html = fs.readFileSync(path.join(pub, "projetos.html"), "utf8");
  assert.match(html, /<header data-app-header data-current="projetos" data-app-shell>/);
  for (const file of SPEC_FILES) {
    const text = fs.readFileSync(path.join(REPO, file), "utf8");
    assert.ok(!EMOJI.test(text), `${file}: no emoji`);
    assert.ok(text.split("\n").length <= 300, `${file}: at most 300 lines`);
    for (const m of text.matchAll(/class="(fa-[a-z]+) /g)) assert.ok(["fa-solid", "fa-regular"].includes(m[1]), `${file}: ${m[1]}`);
  }
  assert.match(fs.readFileSync(path.join(REPO, "ui/server/controllers/static.controller.js"), "utf8"), /"\/projetos" \? "projetos\.html"/);
  if (ctx.base) {
    const res = await fetch(`${ctx.base}/projetos`);
    assert.equal(res.status, 200);
    assert.match(await res.text(), /data-current="projetos"/);
    const screens = await (await fetch(`${ctx.base}/api/screens`)).json();
    assert.ok(screens.screens.some((s) => s.id === "projetos"));
  }
});

test("CP-02: table with aria-sort, three tags, the +N pill and escaped data", async () => {
  const { renderTable } = await load("projetos-view.js");
  const html = renderTable({ projects: LIST, taxonomy: TAXONOMY, activeSlug: "meu-gtd", sortField: "lastChatAt", sortAsc: false });
  assert.equal((html.match(/aria-sort="descending"/g) || []).length, 1);
  assert.equal((html.match(/aria-sort="none"/g) || []).length, 3, "the other sortable columns");
  assert.match(html, /data-sort="lastChatAt"/);
  const row = html.split("<tr>").find((r) => r.includes("meu-gtd"));
  assert.equal((row.match(/class="pj-tag"/g) || []).length, 3);
  assert.match(row, /pj-tag--more"[^>]*title="rotina, ia, java"[^>]*>\+2<\/span>|pj-tag--more"[^>]*>\+2/);
  assert.match(row, /ativo/);
  assert.match(row, /2 pendentes/);
  assert.match(row, /12\/11\/2026/);
  assert.match(html, /em dia/);
  assert.match(html, /sem conversas/);
  assert.ok(!html.includes("<img src=x"), "slug escaped");
  assert.ok(!html.includes("<b>x</b>"), "tag escaped");
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test("CP-03: cards carry the same data, Abrir and the working menu", async () => {
  const { renderCards } = await load("projetos-view.js");
  const html = renderCards({ projects: LIST, taxonomy: TAXONOMY, activeSlug: "" });
  assert.equal((html.match(/class="pj-card"/g) || []).length, 3);
  assert.match(html, /data-open="meu-gtd"/);
  assert.match(html, /fa-user[^>]*><\/i> Pessoal/, "category has icon and text");
  assert.match(html, /14 conversas · último chat 12\/11\/2026/);
  assert.match(html, /aria-label="Mais ações de meu-gtd"/);
  assert.equal((html.match(/class="pj-menu__item" data-menu="/g) || []).length, 9, "3 enabled actions per card (EP-22.06)");
  assert.ok(!/em breve|pj-menu__item"[^>]*disabled/.test(html), "no disabled stub is left");
  assert.ok(!html.includes("<img src=x"));
});

test("CP-04: category radiogroup, tag chips with counts, dimmed tags and active filters", async () => {
  const { renderFilters, renderActive, countActive } = await load("projetos-filters.js");
  const { facetCounts } = await import(pathToFileURL(path.join(pub, "js", "shared", "projetos-model.js")).href);
  const filters = { query: "", category: "pessoal", tags: ["gtd"], showArchived: false };
  const tax = { categories: TAXONOMY };
  const facets = facetCounts(LIST, filters, tax);
  const html = renderFilters({ filters, facets, taxonomy: TAXONOMY });
  assert.match(html, /role="radiogroup" aria-label="Categoria"/);
  assert.match(html, /data-cat="pessoal"[^>]*aria-checked="true"[^>]*tabindex="0"/);
  assert.match(html, /data-cat="trabalho"[^>]*aria-checked="false"[^>]*tabindex="-1"/);
  assert.match(html, /data-cat="none"/, "Sem categoria chip");
  assert.match(html, /data-tag="gtd"[^>]*aria-pressed="true"/);
  assert.match(html, /data-tag="obsidian"[^>]*aria-pressed="false"/);
  assert.ok(facets.tags.some((t) => t.empty), "a tag with no result exists in this data");
  assert.equal((html.match(/data-tag="/g) || []).length, facets.tags.length, "dimmed tags are not hidden");
  assert.match(html, /pj-chip--tag is-zero"[^>]*aria-disabled="true"/);
  assert.match(html, /\(sem resultados\)/);
  assert.match(html, /data-archived/);
  const active = renderActive(filters, TAXONOMY);
  assert.match(active, /Remover filtro Pessoal/);
  assert.match(active, /Remover filtro gtd/);
  assert.match(active, /data-action="clear-filters">Limpar filtros/);
  assert.equal(renderActive({ query: "", category: null, tags: [], showArchived: false }, TAXONOMY), "");
  assert.equal(countActive({ ...filters, showArchived: true }), 3);
});

test("CP-05: loading, empty by filter, empty total, error that keeps the filters, and the invalid warning", async () => {
  const { renderSkeleton, renderState, invalidNotice } = await load("projetos-view.js");
  const { renderFilters, renderActive } = await load("projetos-filters.js");
  assert.equal((renderSkeleton().match(/pj-skeleton__row/g) || []).length, 6);
  assert.match(renderSkeleton(), /role="status"/);
  assert.match(renderState("empty-filter"), /Nenhum projeto com esses filtros\.[\s\S]*data-action="clear-filters"/);
  assert.match(renderState("empty-all"), /Nenhum projeto ainda\.[\s\S]*projects\/_template/);
  assert.match(renderState("error"), /Não foi possível carregar os projetos\.[\s\S]*data-action="retry"[\s\S]*Tentar de novo/);
  const chosen = { query: "gtd", category: "pessoal", tags: ["gtd"], showArchived: false };
  const noData = renderFilters({ filters: chosen, facets: null, taxonomy: [], disabled: true });
  assert.match(noData, /data-cat="pessoal"[^>]*aria-checked="true"[^>]*disabled/, "the chosen category stays, disabled");
  assert.match(noData, /data-tag="gtd"[^>]*aria-pressed="true"/);
  assert.match(renderActive(chosen, []), /Remover filtro gtd/, "the chosen filters stay on screen");
  assert.match(invalidNotice(1), /1 projeto com metadados inválidos/);
  assert.match(invalidNotice(3), /3 projetos com metadados inválidos/);
  assert.equal(invalidNotice(0), "");
});

test("CP-06: live counter text and region", async () => {
  const { counterText } = await load("projetos-view.js");
  assert.equal(counterText(25, 25), "Mostrando 25 de 25 projetos");
  assert.equal(counterText(1, 1), "Mostrando 1 de 1 projeto");
  assert.equal(counterText(0, 7), "Mostrando 0 de 7 projetos");
  assert.match(fs.readFileSync(path.join(pub, "projetos.html"), "utf8"), /id="pjCount" role="status" aria-live="polite"/);
});

test("CP-07: screen state saved, restored, tolerant of invalid values", async () => {
  const { restoreState, statePatch, persistState } = await load("projetos-data.js");
  const saved = { query: "gtd", category: "pessoal", tags: ["gtd"], showArchived: true, sortField: "slug", sortAsc: true, view: "cards" };
  assert.deepEqual(await restoreState(async (id) => (id === "projetos" ? saved : null)), saved);
  const bad = await restoreState(async () => ({ query: 42, category: "x y!", tags: "gtd", sortField: "nope", sortAsc: "yes", view: "grid", showArchived: "true" }));
  assert.deepEqual(bad, { query: "", category: null, tags: [], showArchived: false, sortField: "lastChatAt", sortAsc: false, view: "table" });
  assert.equal((await restoreState(async () => null)).view, "table", "first visit opens in the table");
  assert.equal((await restoreState(async () => { throw new Error("offline"); })).query, "", "a failed load gives the defaults");
  assert.equal(statePatch({ ...saved, category: null }).category, "", "no category is saved as empty text");
  const calls = [];
  await persistState(async (id, patch) => { calls.push([id, patch]); }, saved);
  assert.deepEqual(calls, [["projetos", saved]]);
  await assert.doesNotReject(persistState(async () => { throw new Error("offline"); }, saved));
  const { isKnownScreen } = await import(pathToFileURL(path.join(pub, "js", "shared", "screen-state-migrate.js")).href);
  assert.equal(isKnownScreen("projetos"), true, "the browser client knows the screen (without it nothing is saved)");
  const { getScreen } = require("../ui/server/services/screen-state/registry");
  for (const [key, rule] of Object.entries(getScreen("projetos").campos)) {
    const value = statePatch(saved)[key];
    assert.equal(rule.tipo === "array" ? Array.isArray(value) : typeof value, rule.tipo === "array" ? true : rule.tipo, key);
  }
});

test("CP-08: Abrir selects the project and goes Home; unsaved changes block and lose nothing", async () => {
  const { openProject } = await load("projetos-data.js");
  const { ProjectSelectionStore } = await load("shared/project-selection.js");
  const { UnsavedChangesRegistry } = await load("shared/unsaved-changes.js");
  const posted = [];
  const fetchImpl = async (url, init) => { posted.push([url, JSON.parse(init.body).slug]); return { ok: true, json: async () => ({}) }; };
  const mk = (unsaved) => new ProjectSelectionStore({ fetchImpl, storage: { getItem: () => null, setItem() {} }, location: { href: "http://x/projetos" }, history: { replaceState() {} }, eventTarget: null, unsavedChanges: unsaved });
  const urls = [];
  const navigate = (url) => urls.push(url);
  const projects = [{ slug: "meu-gtd" }, { slug: "outro" }];
  assert.deepEqual(await openProject({ slug: "meu-gtd", projects, selection: mk(new UnsavedChangesRegistry()), navigate }), { ok: true });
  assert.deepEqual(posted, [["/api/project/active", "meu-gtd"]]);
  assert.deepEqual(urls, ["/?p=meu-gtd"]);
  // another project is active and has an unsaved edit: the switch is refused before anything is sent
  const unsaved = new UnsavedChangesRegistry();
  unsaved.mark("edit", { label: "Instruções", projectSlug: "outro" });
  const store = mk(unsaved);
  store.configure(["meu-gtd", "outro"]);
  store.activeProject = "outro";
  const blocked = await openProject({ slug: "meu-gtd", projects, selection: store, navigate });
  assert.equal(blocked.ok, false);
  assert.match(blocked.message, /alterações não salvas/);
  assert.equal(urls.length, 1, "no navigation");
  assert.equal(posted.length, 1, "no request");
  assert.equal(store.activeProject, "outro");
  assert.ok(unsaved.hasChanges({ projectSlug: "outro" }), "the edit is still marked");
  const unknown = await openProject({ slug: "../x", projects, selection: mk(new UnsavedChangesRegistry()), navigate });
  assert.equal(unknown.ok, false, "a slug outside the list never opens");
});

test("CP-09: the header picker offers 'Ver todos os projetos' again", async () => {
  const { renderPanel } = await load("shared/project-picker-view.js");
  for (const reduced of [false, true]) {
    assert.match(renderPanel({ taxonomy: TAXONOMY, reduced }), /<a class="hp-all" href="\/projetos">[\s\S]*Ver todos os projetos<\/a>/);
  }
});

function seed() {
  const meta = (slug, extra) => fs.writeFileSync(path.join(PROJECTS, slug, "project-meta.json"), JSON.stringify({ schema: 1, tags: [], pinned: false, archived: false, updatedAt: null, ...extra }));
  meta("alpha-inicial", { category: "trabalho", tags: ["angular", "java", "design-system", "financeiro", "ia"] });
  meta("meus-treinos", { category: "pessoal", tags: ["gtd", "treino"] });
  meta("plataforma", { category: "plataforma-ia", tags: ["ia"] });
  fs.mkdirSync(path.join(PROJECTS, "minha-rotina", "chats"), { recursive: true });
  meta("minha-rotina", { category: "pessoal", tags: ["rotina"] });
  fs.mkdirSync(path.join(PROJECTS, "quebrado", "chats"), { recursive: true });
  fs.writeFileSync(path.join(PROJECTS, "quebrado", "project-meta.json"), "{ not json");
}

test("CP-10: browser: filter, F5, open, 320 px without sideways scroll, and the phone drawer", { timeout: 180000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  seed();
  const { page, errors } = await ctx.open(t, { url: "/projetos", wait: false });
  await page.waitForFunction(() => /Mostrando \d+ de \d+/.test(document.querySelector("#pjCount")?.textContent || ""));
  assert.equal((await page.textContent("#pjCount")).trim(), "Mostrando 5 de 5 projetos");
  assert.match(await page.textContent("#pjNotice"), /1 projeto com metadados inválidos/);
  assert.equal(await page.locator("table.pj-table").count(), 1, "table by default on desktop");
  assert.equal(await page.locator("table.pj-table tbody tr").count(), 5);
  await capture(page, "projetos-1440");

  await page.click('#pjFilters [data-cat="pessoal"]');
  await page.click('#pjFilters [data-tag="gtd"]');
  assert.equal((await page.textContent("#pjCount")).trim(), "Mostrando 1 de 5 projetos");
  assert.equal(await page.getAttribute('#pjFilters [data-tag="java"]', "aria-disabled"), "true", "dimmed tag stays in the DOM");
  assert.equal(await page.getAttribute('#pjFilters [data-cat="pessoal"]', "aria-checked"), "true");
  await page.fill("#pjSearch", "trein");
  await page.selectOption("#pjSort", "slug");
  await page.click('#pjViews [data-view="cards"]');
  await capture(page, "projetos-filtrados-1440");
  await page.waitForTimeout(700); // the screen state client batches writes
  await page.reload();
  await page.waitForFunction(() => /Mostrando 1 de 5/.test(document.querySelector("#pjCount")?.textContent || ""));
  assert.equal(await page.inputValue("#pjSearch"), "trein");
  assert.equal(await page.inputValue("#pjSort"), "slug");
  assert.equal(await page.getAttribute('#pjFilters [data-tag="gtd"]', "aria-pressed"), "true");
  assert.equal(await page.locator("ul.pj-cards").count(), 1, "the view is restored");

  await page.click("#pjActive [data-action=clear-filters]");
  assert.equal((await page.textContent("#pjCount")).trim(), "Mostrando 5 de 5 projetos");
  await page.fill("#pjSearch", "zzz");
  assert.match(await page.textContent("#pjList"), /Nenhum projeto com esses filtros/);
  await page.fill("#pjSearch", "");

  await page.click('[data-open="meus-treinos"]');
  await page.waitForFunction(() => new URL(location.href).searchParams.get("p") === "meus-treinos" && location.pathname === "/");
  assert.equal(fs.readFileSync(path.join(PROJECTS, ".active"), "utf8").trim(), "meus-treinos");

  const phone = await ctx.open(t, { url: "/projetos", width: 320, height: 640, wait: false });
  await phone.page.waitForFunction(() => /Mostrando \d+ de \d+/.test(document.querySelector("#pjCount")?.textContent || ""));
  assert.equal(await phone.page.locator("table.pj-table").count(), 0, "only cards below 1024 px");
  assert.equal(await phone.page.isVisible("#pjViews"), false);
  assert.equal(await phone.page.isVisible("#pjFilters"), false, "filters live in the drawer");
  const widths = await phone.page.evaluate(() => ({ page: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth }));
  assert.ok(widths.page <= widths.client, `no sideways scroll at 320 px (${widths.page} > ${widths.client})`);
  await capture(phone.page, "projetos-320");
  await phone.page.click("#pjFiltersBtn");
  assert.equal(await phone.page.evaluate(() => document.querySelector("#pjSheet").open), true);
  await phone.page.click('#pjSheetBody [data-cat="pessoal"]');
  assert.match(await phone.page.textContent("#pjSheetDone"), /Ver 2 resultados/);
  assert.equal(await phone.page.textContent("#pjFiltersLabel"), "Filtros (1)");
  const target = await phone.page.locator("#pjSheetBody .pj-chip").first().boundingBox();
  assert.ok(target.height >= 43.9, "44 px touch target");
  await capture(phone.page, "projetos-gaveta-320");
  await phone.page.keyboard.press("Escape");
  assert.equal(await phone.page.evaluate(() => document.querySelector("#pjSheet").open), false);
  assert.deepEqual([...errors, ...phone.errors], []);
});
