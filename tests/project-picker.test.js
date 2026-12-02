// EP-22.04: project picker, pure parts (keyboard, sections, markup) and the switch flow through the page <select>.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { nextIndex, shortcutAction, NO_SHORTCUT_SELECTOR } from "../ui/public/js/shared/project-picker-keys.js";
import { buildSections, reducedProjects, mergeWithOptions, fetchProjects, chooseProject } from "../ui/public/js/shared/project-picker-data.js";
import { renderTrigger, renderPanel, renderBody } from "../ui/public/js/shared/project-picker-view.js";
import { ProjectSelectionStore } from "../ui/public/js/shared/project-selection.js";
import { UnsavedChangesRegistry } from "../ui/public/js/shared/unsaved-changes.js";
import { guardUnsavedTransition } from "../ui/public/js/shared/unsaved-dialog.js";

const TAXONOMY = [
  { id: "trabalho", label: "Trabalho", icon: "fa-solid fa-briefcase" },
  { id: "pessoal", label: "Pessoal", icon: "fa-solid fa-user" },
];
const p = (slug, extra = {}) => ({ slug, category: null, tags: [], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, invalid: false, ...extra });
const LIST = [
  p("meus-treinos", { category: "pessoal", tags: ["treino"], pinned: true }),
  p("dai", { lastChatAt: "2026-11-20T10:00:00Z" }),
  p("saude-prontuario", { category: "trabalho", tags: ["saúde"], lastChatAt: "2026-11-10T10:00:00Z" }),
  p("antigo", { archived: true }),
];
const OPTIONS = [
  { value: "dai", label: "dai" }, { value: "meus-treinos", label: "meus-treinos" }, { value: "antigo", label: "antigo" },
  { value: "_pessoal", label: "Sem projeto" },
];
const slugs = (section) => section.items.map((item) => item.project.slug);
const field = (matches) => ({ matches });
const el = ({ tag = "DIV", editable = false, inside = false } = {}) => ({ tagName: tag, isContentEditable: editable, closest: (sel) => (inside && sel === NO_SHORTCUT_SELECTOR ? field(true) : null) });
const key = (k, extra = {}) => ({ key: k, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...extra });
const view = (state) => renderBody({ query: "", category: null, activeIndex: 0, activeSlug: "dai", taxonomy: TAXONOMY, status: "ready", sections: [], count: 0, ...state });

test("CP-01: arrows move in a circle, an empty list has no active option and other keys change nothing", () => {
  assert.equal(nextIndex(0, 3, "ArrowDown"), 1);
  assert.equal(nextIndex(2, 3, "ArrowDown"), 0);
  assert.equal(nextIndex(0, 3, "ArrowUp"), 2);
  assert.equal(nextIndex(-1, 3, "ArrowDown"), 0);
  assert.equal(nextIndex(1, 3, "a"), 1);
  assert.equal(nextIndex(0, 0, "ArrowDown"), -1);
});

test("CP-02: Ctrl+K opens outside the editors and canvas; slash only outside text fields", () => {
  assert.equal(shortcutAction(key("k", { ctrlKey: true }), el()), "open");
  assert.equal(shortcutAction(key("K", { metaKey: true }), el({ tag: "INPUT" })), "open", "Ctrl+K works from a common field");
  assert.equal(shortcutAction(key("k", { ctrlKey: true }), el({ tag: "TEXTAREA", inside: true })), null, "Studio editor and canvas keep the key");
  assert.equal(shortcutAction(key("k", { ctrlKey: true, shiftKey: true }), el()), null);
  assert.equal(shortcutAction(key("/"), el()), "open");
  for (const target of [el({ tag: "INPUT" }), el({ tag: "TEXTAREA" }), el({ tag: "SELECT" }), el({ editable: true }), el({ inside: true })]) {
    assert.equal(shortcutAction(key("/"), target), null);
  }
  assert.equal(shortcutAction(key("k"), el()), null);
  for (const selector of [".source-editor", ".cv-code-editor", "#canvasStage", ".react-flow"]) assert.ok(NO_SHORTCUT_SELECTOR.includes(selector), selector);
});

test("CP-03: without text the panel shows pinned, recent and all; archived stay out; the personal workspace stays reachable", () => {
  const merged = mergeWithOptions(LIST, OPTIONS);
  assert.deepEqual(merged.map((x) => x.slug), ["meus-treinos", "dai", "saude-prontuario", "antigo", "_pessoal"]);
  const built = buildSections({ projects: merged, taxonomy: TAXONOMY, activeSlug: "meus-treinos" });
  assert.deepEqual(built.sections.map((s) => s.title), ["Fixados", "Recentes", "Todos (4)"]);
  assert.deepEqual(slugs(built.sections[0]), ["meus-treinos"]);
  assert.deepEqual(slugs(built.sections[1]), ["dai", "saude-prontuario"]);
  assert.equal(slugs(built.sections[2]).includes("antigo"), false);
  assert.equal(slugs(built.sections[2]).at(-1), "_pessoal", "the personal workspace comes after the real projects, as in the select");
});

test("CP-04: with text there is one Resultados list, matched by name, category and tag, with the highlight", () => {
  const byName = buildSections({ projects: LIST, taxonomy: TAXONOMY, query: "tre" });
  assert.deepEqual(byName.sections.map((s) => s.title), ["Resultados (1)"]);
  assert.deepEqual(byName.sections[0].items[0].range, { start: 5, end: 8 });
  assert.deepEqual(slugs(buildSections({ projects: LIST, taxonomy: TAXONOMY, query: "saude" }).sections[0]), ["saude-prontuario"]);
  assert.deepEqual(slugs(buildSections({ projects: LIST, taxonomy: TAXONOMY, query: "trabalho" }).sections[0]), ["saude-prontuario"]);
  assert.match(view({ query: "tre", ...byName }), /meus-<mark>tre<\/mark>inos/);
});

test("CP-05: a category chip filters the groups and an empty result offers to clear the search", () => {
  const filtered = buildSections({ projects: LIST, taxonomy: TAXONOMY, category: "pessoal" });
  assert.deepEqual(filtered.sections.at(-1).title, "Todos (1)");
  const none = buildSections({ projects: LIST, taxonomy: TAXONOMY, query: "xyz" });
  assert.equal(none.count, 0);
  const html = view({ query: "xyz", ...none });
  assert.match(html, /Nenhum projeto com “xyz”/);
  assert.match(html, /data-action="clear"/);
});

test("CP-06: choosing a project goes through the page select, so the guard lists blockers and only forces after a choice", async () => {
  const events = [];
  const select = {
    value: "dai", disabled: false, options: [{ value: "dai" }, { value: "meus-treinos" }],
    dispatchEvent: (event) => { events.push(event.type); return true; }, append() {},
  };
  assert.equal(chooseProject(select, "meus-treinos", { current: "dai" }), true);
  assert.deepEqual([select.value, events], ["meus-treinos", ["change"]]);
  assert.equal(chooseProject(select, "dai", { current: "dai" }), false, "the active project is not switched again");
  assert.equal(events.length, 1);
  select.disabled = true;
  assert.equal(chooseProject(select, "dai", { current: "meus-treinos" }), false, "a switch in progress is not repeated");

  const unsaved = new UnsavedChangesRegistry();
  const store = new ProjectSelectionStore({ unsavedChanges: unsaved, storage: null, history: null, location: { href: "http://x/" }, eventTarget: null });
  store.configure(["dai", "meus-treinos"]);
  await store.select("dai", { syncBackend: false });
  unsaved.mark("studio:a", { label: "app.js alterado", projectSlug: "dai" });
  const calls = [];
  let shown = null;
  const run = (choice) => guardUnsavedTransition(async ({ force }) => {
    calls.push(force);
    return store.select("meus-treinos", { force, syncBackend: false });
  }, { requestDecision: async ({ blockers }) => { shown = blockers.map((b) => b.label); return choice; }, clear: (id) => unsaved.clear(id) });
  assert.equal(await run("cancel"), false);
  assert.deepEqual([calls, shown, store.activeProject], [[false], ["app.js alterado"], "dai"]);
  assert.equal(await run("discard"), "meus-treinos");
  assert.deepEqual(calls, [false, false, true]);
});

test("CP-07: without the API the picker uses the select list, with search by name and no categories", async () => {
  for (const fetchImpl of [async () => ({ ok: false, json: async () => ({}) }), async () => { throw new Error("offline"); }, async () => ({ ok: true, json: async () => ({ nope: 1 }) })]) {
    assert.deepEqual(await fetchProjects(fetchImpl), { ok: false });
  }
  const ok = await fetchProjects(async () => ({ ok: true, json: async () => ({ projects: LIST, taxonomy: TAXONOMY }) }));
  assert.deepEqual([ok.ok, ok.projects.length, ok.taxonomy.length], [true, 4, 2]);
  const reduced = reducedProjects(OPTIONS);
  const all = buildSections({ projects: reduced, reduced: true });
  assert.deepEqual(all.sections.map((s) => s.title), ["Todos (4)"]);
  assert.deepEqual(slugs(buildSections({ projects: reduced, reduced: true, query: "trei" }).sections[0]), ["meus-treinos"]);
  assert.deepEqual(slugs(buildSections({ projects: reduced, reduced: true, query: "sem projeto" }).sections[0]), ["_pessoal"]);
  assert.equal(buildSections({ projects: reduced, reduced: true, query: "categoria" }).count, 0);
});

test("CP-08: loading shows a skeleton, a failed load offers to try again and keeps the list", () => {
  assert.match(view({ status: "loading" }), /hp-skeleton/);
  assert.match(view({ status: "error" }), /Não foi possível carregar os projetos/);
  const kept = view({ status: "error", ...buildSections({ projects: reducedProjects(OPTIONS), reduced: true }) });
  assert.match(kept, /data-action="retry"/);
  assert.match(kept, /role="option"/);
});

test("CP-09: combobox roles, live counter, escaped data, FontAwesome icons and the Projetos footer and no emoji", () => {
  const hostile = p('x"><img src=x onerror=alert(1)>', { category: "trabalho" });
  const built = buildSections({ projects: [hostile, ...LIST], taxonomy: TAXONOMY });
  const html = renderTrigger({ label: "<b>x</b>" }) + renderPanel({ taxonomy: TAXONOMY, category: null, reduced: false }) + view(built);
  for (const needle of ['role="combobox"', 'aria-expanded="true"', 'role="listbox"', 'role="option"', 'aria-live="polite"', "Ctrl K", "fa-solid fa-briefcase"]) assert.ok(html.includes(needle), needle);
  assert.equal(html.includes("<img"), false);
  assert.equal(html.includes("<b>x</b>"), false);
  assert.ok(html.includes('href="/projetos"'), "the footer leads to the Projetos tab (22.05)");
  assert.equal(renderPanel({ taxonomy: [], category: null, reduced: true }).includes("hp-chips"), false);
  assert.ok(!/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(html));
});

test("CP-10: the pages declare the picker on their select, load its style and keep the select as reserve", () => {
  for (const [file, id] of [["index.html", "sel"], ["office.html", "projectSelect"]]) {
    const html = fs.readFileSync(`ui/public/${file}`, "utf8");
    assert.match(html, new RegExp(`<select id="${id}"[^>]*data-project-picker`));
    assert.match(html, /\/css\/project-picker\.css/);
  }
  for (const name of ["project-picker.js", "project-picker-view.js", "project-picker-keys.js", "project-picker-data.js"]) {
    const source = fs.readFileSync(`ui/public/js/shared/${name}`, "utf8");
    assert.ok(source.split("\n").length <= 300, `${name} under 300 lines`);
  }
  const css = fs.readFileSync("ui/public/css/project-picker.css", "utf8");
  assert.match(css, /max-width:\s*639px/);
  assert.match(css, /min-height:\s*44px/);
  assert.match(css, /prefers-reduced-motion/);
});

test("CP-17: filtering and building the panel with 100 projects stays under 100 ms", () => {
  const many = Array.from({ length: 100 }, (_, i) => p(`projeto-${String(i).padStart(3, "0")}`, {
    category: i % 2 ? "trabalho" : "pessoal", tags: [`t${i % 7}`], pinned: i % 25 === 0, lastChatAt: `2026-11-${String(1 + (i % 28)).padStart(2, "0")}T10:00:00Z`,
  }));
  const started = performance.now();
  for (const query of ["", "projeto-05"]) view({ query, ...buildSections({ projects: many, taxonomy: TAXONOMY, query }) });
  assert.ok(performance.now() - started < 100);
});
