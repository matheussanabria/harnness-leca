// EP-22.06: classify from the Projetos tab. docs/features/projects-tab/02-bdd.feature (CP-12 to CP-16, CP-20).
// Rules and save flows run on plain stubs; CP-20 runs in Chrome on a temporary root (skipped without Chrome).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { PROJECTS, shellBrowser, capture } = require("./helpers/app-shell-browser");

const pub = path.join(__dirname, "..", "ui", "public", "js");
const load = (name) => import(pathToFileURL(path.join(pub, name)).href);
const TAXONOMY = [
  { id: "trabalho", label: "Trabalho", icon: "fa-solid fa-briefcase" },
  { id: "pessoal", label: "Pessoal", icon: "fa-solid fa-user" },
];
const p = (slug, extra = {}) => ({ slug, category: null, tags: [], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, invalid: false, ...extra });
const answer = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const ctx = shellBrowser(test);

test("CP-12: the menu offers Classificar, Fixar and Arquivar, worded by the current state and escaped", async () => {
  const { renderMenu } = await load("projetos-classify-view.js");
  const plain = renderMenu(p("meu-gtd"));
  assert.match(plain, /data-menu="classify"[^>]*>[\s\S]*Classificar/);
  assert.match(plain, /data-menu="pin"[^>]*>[\s\S]*Fixar/);
  assert.match(plain, /data-menu="archive"[^>]*>[\s\S]*Arquivar/);
  assert.ok(!/disabled/.test(plain), "all three are enabled");
  const flagged = renderMenu(p("<img src=x onerror=alert(1)>", { pinned: true, archived: true }));
  assert.match(flagged, /Desafixar/);
  assert.match(flagged, /Desarquivar/);
  assert.ok(!flagged.includes("<img"), "the slug is escaped");
  assert.match(flagged, /data-menu-for="&lt;img/);
});

test("CP-13: dialog rules: lowercase tags, no duplicate, limits that explain themselves, category empty or in the taxonomy", async () => {
  const { addTag, validateDraft, suggestionsFor, draftOf } = await load("projetos-classify.js");
  assert.deepEqual(addTag([], "  GTD "), { ok: true, tags: ["gtd"] });
  assert.match(addTag(["gtd"], "Gtd").error, /já foi adicionada/);
  assert.match(addTag([], "   ").error, /Digite uma tag/);
  assert.equal(addTag([], "a".repeat(24)).ok, true, "24 characters fit");
  assert.match(addTag([], "a".repeat(25)).error, /no máximo 24 caracteres/);
  const eight = ["a", "b", "c", "d", "e", "f", "g", "h"];
  assert.match(addTag(eight, "i").error, /No máximo 8 tags/);
  assert.deepEqual(validateDraft({ category: null, tags: [], pinned: false, archived: false }, TAXONOMY), {}, "empty category means Sem categoria");
  assert.deepEqual(validateDraft({ category: "pessoal", tags: [], pinned: false, archived: false }, TAXONOMY), {});
  assert.ok(validateDraft({ category: "inventada", tags: [], pinned: false, archived: false }, TAXONOMY).category);
  assert.ok(validateDraft({ category: null, tags: [...eight, "i"], pinned: false, archived: false }, TAXONOMY).tags);
  const list = [p("a", { tags: ["ia", "gtd"] }), p("b", { tags: ["ia"] }), p("c", { tags: ["java"] })];
  assert.deepEqual(suggestionsFor(list, ["gtd"]), ["ia", "java"], "most used first, without the ones already chosen");
  const project = p("a", { tags: ["x"] });
  const draft = draftOf(project);
  draft.tags.push("y");
  assert.deepEqual(project.tags, ["x"], "the draft is a copy");
});

test("CP-14: saving sends the four fields and the list, the facet counts and the picker follow without a reload", async () => {
  const { createSession, applyMeta } = await load("projetos-classify.js");
  const { facetCounts, filterProjects } = await load("shared/projetos-model.js");
  const { buildSections } = await load("shared/project-picker-data.js");
  const projects = [p("meu-gtd", { chatCount: 4 }), p("minha-rotina", { category: "pessoal", tags: ["rotina"] })];
  const calls = [];
  const post = async (url, body) => { calls.push({ url, body }); return answer(200, { schema: 1, ...body, updatedAt: "2026-12-02T00:00:00Z" }); };
  const session = createSession({ project: projects[0], taxonomy: TAXONOMY, post });
  session.setCategory("pessoal");
  assert.equal(session.addTag("GTD"), true);
  session.setFlag("pinned", true);
  const result = await session.submit();
  assert.equal(result.ok, true);
  assert.deepEqual(calls, [{ url: "/api/project/meu-gtd/meta", body: { category: "pessoal", tags: ["gtd"], pinned: true, archived: false } }]);
  const next = applyMeta(projects, "meu-gtd", result.meta);
  assert.equal(next[0].chatCount, 4, "counts stay");
  assert.deepEqual([next[0].category, next[0].tags, next[0].pinned], ["pessoal", ["gtd"], true]);
  assert.equal(projects[0].category, null, "the old list is not mutated");
  const before = facetCounts(projects, {}, { categories: TAXONOMY });
  const after = facetCounts(next, {}, { categories: TAXONOMY });
  assert.deepEqual([before.categories.pessoal, after.categories.pessoal], [1, 2]);
  assert.ok(after.tags.some((t) => t.tag === "gtd"));
  assert.equal(filterProjects(next, { category: "pessoal", tags: ["gtd"] }, { categories: TAXONOMY }).length, 1);
  const sections = buildSections({ projects: next, taxonomy: TAXONOMY }).sections;
  assert.deepEqual(sections.find((s) => s.id === "pinned").items.map((i) => i.project.slug), ["meu-gtd"], "the picker lists it under Fixados");
});

test("CP-15: a validation error from the server shows on its field, keeps the draft and applies nothing", async () => {
  const { createSession } = await load("projetos-classify.js");
  const project = p("meu-gtd", { tags: ["gtd"] });
  const refuse = (field, error) => async () => answer(400, { error, code: "INVALID_TAG", field });
  let session = createSession({ project, taxonomy: TAXONOMY, post: refuse("tags[1]", "A tag tem no maximo 24 caracteres.") });
  session.addTag("nova");
  session.setCategory("trabalho");
  let result = await session.submit();
  assert.equal(result.ok, false);
  assert.match(session.state.errors.tags, /24 caracteres/);
  assert.equal(session.state.errors.category, "");
  assert.deepEqual(session.state.draft.tags, ["gtd", "nova"], "typed tags survive");
  assert.equal(session.state.draft.category, "trabalho");
  assert.equal(session.state.saving, false);
  session = createSession({ project, taxonomy: TAXONOMY, post: refuse("category", "Categoria fora da taxonomia.") });
  result = await session.submit();
  assert.match(session.state.errors.category, /taxonomia/);
  let called = false;
  session = createSession({ project, taxonomy: [], post: async () => { called = true; return answer(200, {}); } });
  session.setCategory("pessoal");
  await session.submit();
  assert.equal(called, false, "a category outside the taxonomy is stopped before the network");
  assert.ok(session.state.errors.category);
});

test("CP-16: a network or storage failure keeps everything typed and offers Tentar de novo; the retry saves", async () => {
  const { createSession } = await load("projetos-classify.js");
  const replies = [() => { throw new TypeError("fetch failed"); }, () => answer(500, { error: "Nao foi possivel gravar os metadados.", code: "STORAGE_ERROR" }), () => answer(403, { error: "Acao restrita ao loopback.", code: "FORBIDDEN" }), () => answer(200, { schema: 1, category: "pessoal", tags: ["a"], pinned: false, archived: true })];
  const session = createSession({ project: p("meu-gtd"), taxonomy: TAXONOMY, post: async () => replies.shift()() });
  session.setCategory("pessoal");
  session.addTag("a");
  session.setFlag("archived", true);
  const texts = [];
  for (let i = 0; i < 3; i += 1) {
    const result = await session.submit();
    assert.equal(result.ok, false);
    assert.equal(session.state.retry, true, "Tentar de novo is offered");
    assert.deepEqual(session.state.draft, { category: "pessoal", tags: ["a"], pinned: false, archived: true });
    texts.push(session.state.errors.form);
  }
  assert.match(texts[0], /Sem conexão/);
  assert.match(texts[1], /Não foi possível gravar/);
  assert.match(texts[2], /neste computador/);
  const final = await session.submit();
  assert.equal(final.ok, true);
  assert.equal(session.state.errors.form, "", "the error is cleared by the retry");
});

function seedBrowser() {
  const meta = (slug, extra = {}) => fs.writeFileSync(path.join(PROJECTS, slug, "project-meta.json"), JSON.stringify({ schema: 1, category: null, tags: ["ia"], pinned: false, archived: false, updatedAt: null, ...extra }));
  meta("alpha-inicial");
  meta("meus-treinos");
  meta("plataforma", { category: "plataforma-ia" });
}
const read = (slug) => JSON.parse(fs.readFileSync(path.join(PROJECTS, slug, "project-meta.json"), "utf8"));

test("CP-20: browser: classify with the keyboard, fixar, focus back, F5, picker and 320 px", { timeout: 180000 }, async (t) => {
  if (!ctx.browser) return t.skip("no browser available");
  seedBrowser();
  const { page, errors } = await ctx.open(t, { url: "/projetos", wait: false });
  await page.waitForFunction(() => /Mostrando \d+ de \d+/.test(document.querySelector("#pjCount")?.textContent || ""));
  const dialogOpen = () => page.evaluate(() => document.querySelector("#pjClassify").open);
  const focusedMenu = async () => { // the close event is a queued task: wait for the focus to land
    await page.waitForFunction(() => document.activeElement?.dataset?.menuFor, null, { timeout: 2000 }).catch(() => {});
    return page.evaluate(() => document.activeElement?.dataset?.menuFor || "");
  };

  await page.click('summary[data-menu-for="meus-treinos"]');
  await page.click('[data-menu="classify"][data-slug="meus-treinos"]');
  assert.equal(await dialogOpen(), true);
  assert.equal(await page.evaluate(() => document.activeElement?.name), "pjc-category", "focus starts on the category");
  await capture(page, "classificar-1440");
  await page.keyboard.press("Escape");
  assert.equal(await dialogOpen(), false, "Esc closes");
  assert.equal(await focusedMenu(), "meus-treinos", "focus returns to the ... button");

  await page.keyboard.press("Enter"); // the summary is focused: Enter opens its menu
  await page.click('[data-menu="classify"][data-slug="meus-treinos"]');
  for (let i = 0; i < 3; i += 1) await page.keyboard.press("ArrowRight"); // Sem categoria, Trabalho, Negocios, Pessoal
  assert.equal(await page.evaluate(() => document.querySelector("input[name=pjc-category]:checked").value), "pessoal");
  await page.keyboard.press("Tab"); // the seeded tag "ia" has a remove button first
  assert.equal(await page.evaluate(() => document.activeElement.dataset.tagRemove), "ia");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.id), "pjcTagInput");
  await page.keyboard.type("x".repeat(30));
  await page.keyboard.press("Enter");
  assert.match(await page.textContent("#pjcTagErr"), /no máximo 24 caracteres/);
  assert.equal(await page.getAttribute("#pjcTagErr", "role"), "alert");
  assert.equal(await page.inputValue("#pjcTagInput"), "x".repeat(30), "the typed text stays");
  await page.fill("#pjcTagInput", "GTD");
  await page.keyboard.press("Enter");
  assert.deepEqual((await page.locator("#pjcChips .pj-active-chip").allTextContents()).map((t) => t.trim()), ["ia", "gtd"], "lowercase, after the existing tag");

  await page.route("**/api/project/meus-treinos/meta", (route) => route.abort());
  await page.fill("#pjcTagInput", "Casa");
  await page.click("#pjcSave");
  await page.waitForSelector('#pjcFormErr [data-pjc="retry"]');
  assert.equal(await dialogOpen(), true, "a network failure keeps the dialog open");
  assert.equal(await page.locator("#pjcChips .pj-active-chip").count(), 3, "the pending tag was kept as a chip");
  assert.equal(await page.isChecked('input[name="pjc-category"][value="pessoal"]'), true);
  await page.unroute("**/api/project/meus-treinos/meta");
  await page.click('#pjcFormErr [data-pjc="retry"]');
  await page.waitForFunction(() => !document.querySelector("#pjClassify").open);
  assert.equal(await focusedMenu(), "meus-treinos", "focus is back on the repainted ... button");
  assert.deepEqual([read("meus-treinos").category, read("meus-treinos").tags], ["pessoal", ["ia", "gtd", "casa"]]);
  assert.match(await page.textContent('tr:has([data-open="meus-treinos"])'), /Pessoal/);
  assert.match(await page.textContent('#pjFilters [data-cat="pessoal"]'), /1/, "the facet count follows");

  await page.click('summary[data-menu-for="alpha-inicial"]');
  assert.match(await page.textContent('[data-menu="pin"][data-slug="alpha-inicial"]'), /Fixar/);
  await page.click('[data-menu="pin"][data-slug="alpha-inicial"]');
  await page.waitForSelector('tr:has([data-open="alpha-inicial"]) .pj-pin', { state: "attached" }); // the icon font is stubbed, so the span has no size
  assert.equal(read("alpha-inicial").pinned, true);
  assert.equal(await focusedMenu(), "alpha-inicial");
  await page.reload();
  await page.waitForFunction(() => /Mostrando \d+ de \d+/.test(document.querySelector("#pjCount")?.textContent || ""));
  assert.match(await page.textContent('tr:has([data-open="meus-treinos"])'), /Pessoal/, "F5 keeps it");
  await page.waitForSelector("header.app-shell .hp-trigger");
  await page.click(".hp-trigger");
  await page.waitForSelector("#hp-group-pinned");
  assert.deepEqual(await page.locator('.hp-dialog [role="group"][aria-labelledby="hp-group-pinned"] .hp-option').evaluateAll((o) => o.map((x) => x.dataset.slug)), ["alpha-inicial"]);
  await page.keyboard.press("Escape");

  const phone = await ctx.open(t, { url: "/projetos", width: 320, height: 640, wait: false });
  await phone.page.waitForFunction(() => /Mostrando \d+ de \d+/.test(document.querySelector("#pjCount")?.textContent || ""));
  await phone.page.click('summary[data-menu-for="plataforma"]');
  await phone.page.click('[data-menu="classify"][data-slug="plataforma"]');
  const widths = await phone.page.evaluate(() => ({ page: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth), client: document.documentElement.clientWidth, dialog: document.querySelector("#pjClassify").scrollWidth - document.querySelector("#pjClassify").clientWidth }));
  assert.ok(widths.page <= widths.client && widths.dialog <= 0, `no sideways scroll at 320 px (${JSON.stringify(widths)})`);
  assert.ok((await phone.page.locator(".pj-radio").first().boundingBox()).height >= 43.9, "44 px target");
  assert.ok((await phone.page.locator("#pjcSave").boundingBox()).height >= 43.9);
  await capture(phone.page, "classificar-320");
  assert.deepEqual([...errors, ...phone.errors], []);
});
