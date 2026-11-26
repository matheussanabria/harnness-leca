// EP-22.03: pure model of the project list (search, filters, sort, facets, picker groups, screen state). No DOM.
import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeText, matchesQuery, filterProjects, sortProjects, facetCounts, groupForPicker,
  highlightRange, normalizeTagInput, toScreenState, fromScreenState,
} from "../ui/public/js/shared/projetos-model.js";

const TAXONOMY = {
  schema: 1,
  categories: [
    { id: "trabalho", label: "Trabalho", icon: "fa-solid fa-briefcase" },
    { id: "negocios", label: "Negócios", icon: "fa-solid fa-store" },
    { id: "pessoal", label: "Pessoal", icon: "fa-solid fa-user" },
    { id: "plataforma-ia", label: "Plataforma e IA", icon: "fa-solid fa-microchip" },
  ],
};

const p = (slug, extra = {}) => ({
  slug, category: null, tags: [], pinned: false, archived: false, chatCount: 0, lastChatAt: null, pendingReviews: 0, invalid: false, ...extra,
});

/** Mixed fixture: accents, an archived project, one without lastChatAt, one without category. */
const LIST = () => [
  p("meus-treinos", { category: "pessoal", tags: ["treino", "saúde"], pinned: true, chatCount: 12, lastChatAt: "2026-11-20T10:00:00Z" }),
  p("harness-leca", { category: "plataforma-ia", tags: ["core"], pinned: true, chatCount: 90, lastChatAt: "2026-11-26T10:00:00Z", pendingReviews: 3 }),
  p("57multimarcas", { category: "negocios", tags: ["loja", "core"], chatCount: 20, lastChatAt: "2026-11-25T10:00:00Z" }),
  p("contabilidade", { category: "trabalho", tags: ["saude"], chatCount: 5, lastChatAt: "2026-11-10T10:00:00Z" }),
  p("antigo", { category: "negocios", tags: ["loja"], archived: true, chatCount: 2, lastChatAt: "2026-01-01T10:00:00Z" }),
  p("sem-conversa", { category: "trabalho", chatCount: 0 }),
  p("inbox"),
];
const slugs = (list) => list.map((item) => item.slug);

test("CP-01: search ignores case and accents and matches slug, category label and tag", () => {
  assert.equal(normalizeText("Saúde"), "saude");
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "tre" }, TAXONOMY)), ["meus-treinos"]);
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "treino" }, TAXONOMY)), ["meus-treinos"], "tag as target");
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "saude" }, TAXONOMY)), ["meus-treinos", "contabilidade"], "accent-insensitive on tags");
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "NEGOCIOS" }, TAXONOMY)), ["57multimarcas"], "category label as target; archived stays hidden");
  assert.equal(matchesQuery(p("inbox"), "sem categoria", TAXONOMY), true, "a project with no category is found by how it is shown");
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "   " }, TAXONOMY)).length, 6, "blank query filters nothing");
});

test("CP-02: several words must all match", () => {
  assert.deepEqual(slugs(filterProjects(LIST(), { query: "core loja" }, TAXONOMY)), ["57multimarcas"]);
  assert.deepEqual(filterProjects(LIST(), { query: "core zzz" }, TAXONOMY), []);
});

test("CP-03: tags use AND, category is single, archived are hidden unless asked", () => {
  assert.deepEqual(slugs(filterProjects(LIST(), { tags: ["core", "loja"] }, TAXONOMY)), ["57multimarcas"]);
  assert.deepEqual(slugs(filterProjects(LIST(), { tags: ["loja"] }, TAXONOMY)), ["57multimarcas"], "archived antigo hidden");
  assert.deepEqual(slugs(filterProjects(LIST(), { tags: ["loja"], showArchived: true }, TAXONOMY)), ["57multimarcas", "antigo"]);
  assert.deepEqual(slugs(filterProjects(LIST(), { category: "trabalho" }, TAXONOMY)), ["contabilidade", "sem-conversa"]);
  assert.deepEqual(slugs(filterProjects(LIST(), { category: null }, TAXONOMY)).length, 6, "null category means all");
  assert.deepEqual(slugs(filterProjects(LIST(), { category: "none" }, TAXONOMY)), ["inbox"], "'none' selects projects without category");
});

test("CP-04: no function changes the list it receives", () => {
  const list = LIST();
  const copy = JSON.parse(JSON.stringify(list));
  const filters = { query: "x", tags: ["core"], category: "negocios", showArchived: true };
  filterProjects(list, filters, TAXONOMY);
  sortProjects(list, { field: "slug", asc: true });
  facetCounts(list, filters, TAXONOMY);
  groupForPicker(list, { activeSlug: "inbox", recentLimit: 3 });
  assert.deepEqual(list, copy);
  assert.deepEqual(filters, { query: "x", tags: ["core"], category: "negocios", showArchived: true });
});

test("CP-05: sort is stable, puts projects without lastChatAt last and flips asc/desc", () => {
  assert.deepEqual(slugs(sortProjects(LIST(), { field: "lastChatAt", asc: false })), [
    "harness-leca", "57multimarcas", "meus-treinos", "contabilidade", "antigo", "inbox", "sem-conversa"]);
  assert.deepEqual(slugs(sortProjects(LIST(), { field: "lastChatAt", asc: true })), [
    "antigo", "contabilidade", "meus-treinos", "57multimarcas", "harness-leca", "inbox", "sem-conversa"],
  "ascending reverses the dated ones but keeps undated last, tie broken by slug");
  assert.deepEqual(slugs(sortProjects(LIST(), { field: "chatCount", asc: false })).slice(0, 3), ["harness-leca", "57multimarcas", "meus-treinos"]);
  assert.deepEqual(slugs(sortProjects(LIST(), { field: "slug", asc: true })).slice(0, 3), ["57multimarcas", "antigo", "contabilidade"]);
  assert.deepEqual(slugs(sortProjects(LIST(), { field: "pendingReviews", asc: false }))[0], "harness-leca");
  const ties = [p("b", { chatCount: 1 }), p("a", { chatCount: 1 }), p("c", { chatCount: 1 })];
  assert.deepEqual(slugs(sortProjects(ties, { field: "chatCount", asc: false })), ["a", "b", "c"], "equal values fall back to slug");
  assert.deepEqual(slugs(sortProjects(ties, { field: "bogus", asc: false })), ["a", "b", "c"], "unknown field falls back to the default order");
});

test("CP-06: facet counts consider the other filters and flag tags that become empty", () => {
  const all = facetCounts(LIST(), {}, TAXONOMY);
  assert.deepEqual(all.categories, { all: 6, none: 1, trabalho: 2, negocios: 1, pessoal: 1, "plataforma-ia": 1 });
  assert.deepEqual(all.tags.map((t) => t.tag), ["core", "loja", "saude", "saúde", "treino"].sort(), "stable alphabetical order, archived tags not counted unless shown");
  const byCore = facetCounts(LIST(), { tags: ["core"] }, TAXONOMY);
  const tag = (name) => byCore.tags.find((t) => t.tag === name);
  assert.deepEqual([tag("core").count, tag("core").empty], [2, false]);
  assert.deepEqual([tag("loja").count, tag("loja").empty], [1, false], "selected core AND loja");
  assert.deepEqual([tag("treino").count, tag("treino").empty], [0, true], "other filters zero it: dimmed, not hidden");
  const queried = facetCounts(LIST(), { query: "core", category: "trabalho" }, TAXONOMY);
  assert.equal(queried.categories.all, 2, "the category itself is not applied to its own counts");
  assert.equal(queried.categories.trabalho, 0);
  assert.equal(facetCounts(LIST(), { showArchived: true }, TAXONOMY).categories.all, 7);
});

test("CP-07: picker groups are pinned, recent and all, without archived and without duplicates", () => {
  const groups = groupForPicker(LIST(), { activeSlug: "harness-leca", recentLimit: 3 });
  assert.deepEqual(slugs(groups.pinned), ["harness-leca", "meus-treinos"]);
  assert.deepEqual(slugs(groups.recent), ["57multimarcas", "contabilidade"], "pinned and the active project are not repeated in recent");
  assert.equal(slugs(groups.all).includes("antigo"), false);
  assert.equal(groups.all.length, 6);
  const other = groupForPicker(LIST(), { activeSlug: "57multimarcas", recentLimit: 3 });
  assert.deepEqual(slugs(other.recent), ["contabilidade"], "the active project is not offered as a recent one");
  assert.equal(groupForPicker(LIST(), { activeSlug: "x", recentLimit: 1 }).recent.length, 1);
  const dated = Array.from({ length: 5 }, (_, i) => p(`d${i}`, { lastChatAt: `2026-11-0${i + 1}T10:00:00Z` }));
  assert.deepEqual(slugs(groupForPicker(dated, { activeSlug: "x" }).recent), ["d4", "d3", "d2"], "default limit is 3, most recent first");
});

test("CP-08: highlight returns the matched range in the slug", () => {
  assert.deepEqual(highlightRange("meus-treinos", "tre"), { start: 5, end: 8 });
  assert.deepEqual(highlightRange("Meus-Treinos", "TRE"), { start: 5, end: 8 });
  assert.deepEqual(highlightRange("meus-treinos", "zz tre"), { start: 5, end: 8 }, "first word that matches");
  assert.equal(highlightRange("meus-treinos", "zzz"), null);
  assert.equal(highlightRange("meus-treinos", "  "), null);
});

test("CP-09: tag input follows the server rule and reports why it fails", () => {
  assert.deepEqual(normalizeTagInput("  Treino "), { ok: true, value: "treino", error: null });
  assert.deepEqual(normalizeTagInput("x".repeat(24)).ok, true);
  assert.deepEqual([normalizeTagInput("x".repeat(25)).ok, normalizeTagInput("x".repeat(25)).error], [false, "too-long"]);
  assert.equal(normalizeTagInput("   ").error, "empty");
  assert.equal(normalizeTagInput(7).error, "not-text");
});

test("CP-10: screen state round trip and tolerant restore", () => {
  const filters = { query: "tre", category: "pessoal", tags: ["treino"], showArchived: true, sortField: "chatCount", sortAsc: true, view: "table" };
  assert.deepEqual(fromScreenState(toScreenState(filters)), filters);
  const defaults = { query: "", category: null, tags: [], showArchived: false, sortField: "lastChatAt", sortAsc: false, view: "cards" };
  assert.deepEqual(fromScreenState(undefined), defaults);
  assert.deepEqual(fromScreenState(null), defaults);
  assert.deepEqual(fromScreenState("lixo"), defaults);
  assert.deepEqual(fromScreenState({ query: 5, category: 3, tags: "x", showArchived: "sim", sortField: "bogus", sortAsc: "yes", view: "grid" }), defaults, "wrong types and unknown values fall back");
  assert.deepEqual(fromScreenState({ tags: ["ok", 7, "", "OK", "x".repeat(30)], view: "table" }).tags, ["ok"], "bad tags dropped, duplicates removed");
  assert.equal(fromScreenState({ query: "a" }).sortField, "lastChatAt", "missing field takes the default");
});

test("CP-11: filtering and sorting 100 projects stays under 100 ms", () => {
  const many = Array.from({ length: 100 }, (_, i) => p(`projeto-${String(i).padStart(3, "0")}`, {
    category: TAXONOMY.categories[i % 4].id, tags: [`t${i % 7}`, `u${i % 5}`], chatCount: i, lastChatAt: i % 9 ? `2026-11-${String(1 + (i % 28)).padStart(2, "0")}T10:00:00Z` : null,
  }));
  const start = performance.now();
  const result = sortProjects(filterProjects(many, { query: "projeto", tags: ["t1"] }, TAXONOMY), { field: "lastChatAt", asc: false });
  facetCounts(many, { query: "projeto" }, TAXONOMY);
  assert.ok(performance.now() - start < 100, "wide margin, independent of the machine");
  assert.ok(result.length > 0);
});
