import test from "node:test";
import assert from "node:assert/strict";
import { normalizePrefs, DEFAULT_PREFS, toggleLane, setAllLanes, isLaneCollapsed, isCardExpanded, toggleCard, setCardMode, setDensity } from "../ui/public/js/modules/design-scrum-prefs-model.js";
import { createScrumStateAdapter, applyScrumState, scrumStateFromStore } from "../ui/public/js/modules/design-scrum-state.js";
import { ds } from "../ui/public/js/modules/design-scrum-store.js";
import { renderStoryCard } from "../ui/public/js/modules/design-scrum-story-card.js";
import { renderLaneColumn, laneTotals } from "../ui/public/js/modules/design-scrum-lane-column.js";
import { storyMatchesFilters, applyStoryFilters } from "../ui/public/js/modules/design-scrum-filters.js";

const lanes = ["backlog", "discovery", "refinamento"].map((id, order) => ({ id, name: id, order, icon: "list", color: "#888", visible: true, active: true, description: "d" }));
const story = { id: "s1", key: "DIS-1", title: "Titulo", laneId: "backlog", points: 3, priority: "Alta", assignee: "Ana", epicId: null };

test("preferencias invalidas voltam ao padrao e a largura e limitada", () => {
  assert.deepEqual(normalizePrefs(null), DEFAULT_PREFS);
  const p = normalizePrefs({ cardMode: "x", density: 5, drawerWidth: 99999, collapsedLanes: ["a", 3, "a"] });
  assert.equal(p.cardMode, DEFAULT_PREFS.cardMode);
  assert.equal(p.drawerWidth, 720);
  assert.deepEqual(p.collapsedLanes, ["a"]);
});

test("raias: recolher uma, todas e expandir todas", () => {
  let p = normalizePrefs(null);
  p = toggleLane(p, "backlog");
  assert.ok(isLaneCollapsed(p, "backlog"));
  p = setAllLanes(p, ["backlog", "discovery"], true);
  assert.deepEqual(p.collapsedLanes, ["backlog", "discovery"]);
  p = setAllLanes(p, [], false);
  assert.deepEqual(p.collapsedLanes, []);
});

test("recolher a raia mantem contagem e pontos e nao descarta historias", () => {
  const items = [story, { ...story, id: "s2", points: 5 }];
  assert.deepEqual(laneTotals(items), { count: 2, estimated: 2, points: 8 });
  const scrum = { epics: [], lanes, storyTransitions: {} };
  const collapsed = renderLaneColumn(lanes[0], items, { index: 0, last: 2, scrum, prefs: toggleLane(normalizePrefs(null), "backlog") });
  assert.match(collapsed, /is-collapsed/);
  assert.match(collapsed, /aria-expanded="false"/);
  assert.match(collapsed, /scrum-col-count" title="Histórias">2</);
  assert.match(collapsed, /8 pts/);
  assert.ok(!collapsed.includes("scrum-story-card"));
  const open = renderLaneColumn(lanes[0], items, { index: 0, last: 2, scrum, prefs: normalizePrefs(null) });
  assert.equal((open.match(/scrum-story-card /g) || []).length, 2);
});

test("cards: modo global compacto/expandido e excecao individual", () => {
  let p = normalizePrefs({ cardMode: "compact" });
  assert.equal(isCardExpanded(p, "s1"), false);
  p = toggleCard(p, "s1");
  assert.equal(isCardExpanded(p, "s1"), true);
  assert.equal(isCardExpanded(p, "s2"), false);
  p = setCardMode(p, "expanded");
  assert.deepEqual(p.cardOverrides, []);
  assert.equal(isCardExpanded(p, "s1"), true);
  assert.equal(setDensity(p, "compact").density, "compact");
});

test("card compacto mostra ID, titulo e pontos; expandido acrescenta metadados sem inventar campos", () => {
  const compact = renderStoryCard(story, [], {}, lanes, normalizePrefs({ cardMode: "compact" }));
  assert.match(compact, /is-compact/);
  assert.match(compact, /DIS-1/);
  assert.match(compact, /3 pts/);
  assert.ok(!compact.includes("story-card-signals"));
  const expanded = renderStoryCard(story, [], {}, lanes, normalizePrefs({ cardMode: "expanded" }));
  assert.match(expanded, /is-expanded/);
  assert.match(expanded, /story-card-signals/);
  assert.match(expanded, /Ana/);
  const bare = renderStoryCard({ ...story, assignee: null, priority: null, points: null }, [], {}, lanes, normalizePrefs({ cardMode: "expanded" }));
  assert.ok(!bare.includes("story-card-assignee") && !bare.includes("story-pts-badge") && !bare.includes("fa-flag"));
});

test("busca por ID e titulo combina com prioridade, responsavel e situacao", () => {
  const list = [story, { ...story, id: "s2", key: "DIS-2", title: "Outra", priority: "Baixa", laneId: "discovery", assignee: "Bia" }];
  assert.equal(storyMatchesFilters(list[0], { query: "dis-1" }), true);
  assert.equal(storyMatchesFilters(list[0], { query: "outra" }), false);
  assert.deepEqual(applyStoryFilters(list, { priority: "Baixa" }).map((s) => s.key), ["DIS-2"]);
  assert.deepEqual(applyStoryFilters(list, { lane: "backlog", assignee: "Ana" }).map((s) => s.key), ["DIS-1"]);
  assert.deepEqual(applyStoryFilters(list, { query: "dis", priority: "Alta", lane: "discovery" }), []);
});

test("preferencias sobrevivem ao reload via estado de tela, sem registrar acao de auditoria", async () => {
  const saved = [];
  const actions = [];
  const client = { loadScreen: async () => ({}), patchScreen: async (id, state) => { saved.push({ id, state }); return state; }, logAction: async (...args) => { actions.push(args); return true; } };
  Object.assign(ds, { viewPrefs: normalizePrefs(null) });
  const adapter = createScrumStateAdapter(client);
  await adapter.persist({ prefs: { ...normalizePrefs(null), collapsedLanes: ["backlog"], cardMode: "expanded", density: "compact" } });
  assert.equal(saved.length, 1);
  assert.deepEqual(saved[0].state.prefs.collapsedLanes, ["backlog"]);
  assert.equal(actions.length, 0);
  Object.assign(ds, { viewPrefs: normalizePrefs(null) });
  assert.equal(applyScrumState({ prefs: saved[0].state.prefs, priorityFilter: "Alta", laneFilter: "backlog" }), true);
  assert.equal(ds.viewPrefs.cardMode, "expanded");
  assert.equal(scrumStateFromStore().laneFilter, "backlog");
});
