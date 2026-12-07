'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const dir = path.join(__dirname, '..', 'ui', 'public', 'js', 'office', 'scrum-board');
const load = (name) => import(pathToFileURL(path.join(dir, name)).href);
const mod = (name) => import(pathToFileURL(path.join(__dirname, '..', 'ui', 'public', 'js', 'modules', name)).href);

const lanes = [
  { id: 'backlog', name: 'Backlog', order: 0, visible: true, active: true, icon: 'inbox', color: '#64748b' },
  { id: 'pronto-para-dev', name: 'Pronto para dev', order: 1, visible: false, active: true, icon: 'check', color: '#0ea5e9' },
  { id: 'concluido', name: 'Concluido', order: 2, visible: true, active: true, icon: 'circle-check', color: '#22c55e' },
];
const story = (id, laneId, extra = {}) => ({ id, key: id.toUpperCase(), title: `Story ${id}`, laneId, sprintId: 's44', points: 2, status: 'todo', ...extra });
const scrum = () => ({
  activeSprintId: 's44',
  sprints: [
    { id: 's44', name: 'Sprint 44', status: 'active', startDate: '2026-10-27' },
    { id: 's42', name: 'Sprint 42', status: 'active', startDate: '2026-10-27' },
    { id: 's2', name: 'Sprint 2', status: 'completed', startDate: '2026-01-05' },
    { id: 's10', name: 'Sprint 10', status: 'completed', startDate: '2026-03-02' },
  ],
  lanes, epics: [],
  stories: [
    story('a', 'backlog'),
    story('dis-443', 'pronto-para-dev', { key: 'DIS-443', title: 'Integracao com nova tela', sprintId: 's42', priority: 'Baixa', assignee: 'Ana' }),
    story('done', 'concluido', { sprintId: 's42', status: 'done' }),
  ],
  storyTransitions: {},
});

test('DIS-443: story in a hidden lane and in another active sprint is still drawn', async () => {
  const m = await load('scrum-board-model.js');
  const { boardHtml } = await load('scrum-board-view.js');
  const s = scrum();
  assert.ok(m.viewStories(s, 's44').some((x) => x.key === 'DIS-443'), 'carried over into the active sprint');
  assert.ok(!m.viewStories(s, 's44').some((x) => x.id === 'done'), 'done stories are not carried');
  const html = boardHtml({ scrum: s, viewId: 's44', selectedId: null, busy: false });
  assert.match(html, /DIS-443/);
  assert.match(html, /Oculta/);
  assert.match(html, /veio da Sprint 42/);
  assert.ok(boardHtml({ scrum: s, viewId: m.ALL, selectedId: null, busy: false }).includes('DIS-443'));
  assert.deepEqual(m.sprintProgress(s, 's44'), { stories: 1, doneStories: 0, points: 2, donePoints: 0, percent: 0 }, 'progress ignores carried stories');
});

test('lane collapse keeps count and points and moves nothing', async () => {
  const { boardHtml } = await load('scrum-board-view.js');
  const p = await mod('design-scrum-prefs-model.js');
  const collapsed = p.toggleLane(p.normalizePrefs(null), 'backlog');
  const html = boardHtml({ scrum: scrum(), viewId: 's44', selectedId: null, busy: false, prefs: collapsed });
  const lane = html.split('<section').find((part) => part.includes('data-lane="backlog"'));
  assert.match(lane, /is-collapsed/);
  assert.match(lane, /aria-expanded="false"/);
  assert.match(lane, /class="sb-count"[^>]*>1</);
  assert.match(lane, /2 pts/);
  assert.ok(!lane.includes('data-story='), 'cards hidden, not removed from the data');
});

test('cards: compact by default mode, expanded shows only existing fields, individual toggle', async () => {
  const { cardHtml } = await load('scrum-board-card-view.js');
  const p = await mod('design-scrum-prefs-model.js');
  const s = scrum();
  const target = s.stories[1];
  const compact = cardHtml(s, target, false, false, p.normalizePrefs({ cardMode: 'compact' }));
  assert.match(compact, /is-compact/);
  assert.ok(!compact.includes('Ana') && !compact.includes('Baixa'));
  const single = cardHtml(s, target, false, false, p.toggleCard(p.normalizePrefs({ cardMode: 'compact' }), target.id));
  assert.match(single, /is-expanded/);
  assert.match(single, /Ana/);
  assert.match(single, /Baixa/);
  const bare = cardHtml(s, { ...s.stories[0], points: null }, false, false, p.normalizePrefs({ cardMode: 'expanded' }));
  assert.ok(!bare.includes('fa-user') && !bare.includes('fa-flag') && !bare.includes('sb-points'));
});

test('picker groups, orders numerically, searches and hides completed', async () => {
  const { sprintPickerHtml, pickerListHtml } = await load('scrum-board-picker-view.js');
  const p = await mod('design-scrum-prefs-model.js');
  const prefs = p.normalizePrefs(null);
  const list = pickerListHtml({ scrum: scrum(), viewId: 's44', query: '', prefs });
  assert.ok(list.indexOf('Ativas') < list.indexOf('Concluídas') || !list.includes('Concluídas'));
  assert.ok(!list.includes('Sprint 10'), 'completed hidden by default');
  const shown = pickerListHtml({ scrum: scrum(), viewId: 's44', query: '', prefs: { ...prefs, hideCompleted: false } });
  assert.ok(shown.indexOf('Sprint 10') < shown.indexOf('Sprint 2'), 'desc numeric: 10 before 2');
  assert.match(pickerListHtml({ scrum: scrum(), viewId: 's44', query: '10', prefs }), /Sprint 10/);
  const closed = sprintPickerHtml({ scrum: scrum(), viewId: 's44', open: false, query: '', prefs });
  assert.ok(!closed.includes('sb-picker-panel'));
  assert.match(sprintPickerHtml({ scrum: scrum(), viewId: 's44', open: true, query: '', prefs }), /data-picker-search/);
});

test('controller: filters combine, preferences persist and no story or audit call is made', async () => {
  const { createBoardController } = await load('scrum-board-controller.js');
  const { applyStoryFilters } = await mod('design-scrum-filters.js');
  const calls = [];
  const api = { load: async () => ({ ok: true, data: { scrum: scrum() } }), trace: async () => ({ ok: true, data: {} }) };
  for (const name of ['move', 'startSprint', 'closeSprint', 'setImpediment']) api[name] = async () => { calls.push(name); return { ok: false, error: 'x' }; };
  const saved = [];
  let store = null;
  const prefsModel = await mod('design-scrum-prefs-model.js');
  store = prefsModel.normalizePrefs(null);
  const controller = createBoardController({ api, prefsStore: { get: () => store, set: (next) => { store = next; saved.push(next); } } });
  await controller.load();
  controller.controls.toggleLane('backlog');
  controller.controls.setCardMode('expanded');
  controller.controls.setDensity('compact');
  assert.deepEqual(saved.at(-1).collapsedLanes, ['backlog']);
  assert.equal(saved.at(-1).cardMode, 'expanded');
  controller.controls.setAllLanes(true);
  assert.equal(store.collapsedLanes.length, 3);
  controller.controls.setAllLanes(false);
  assert.deepEqual(store.collapsedLanes, []);
  controller.controls.setFilter('query', 'dis-443');
  controller.controls.setFilter('priority', 'Baixa');
  const f = controller.controls.view.filters;
  assert.deepEqual(applyStoryFilters(scrum().stories, f).map((x) => x.key), ['DIS-443']);
  controller.controls.setFilter('assignee', 'Bia');
  assert.deepEqual(applyStoryFilters(scrum().stories, controller.controls.view.filters), []);
  controller.controls.clearFilters();
  assert.equal(controller.controls.view.filters.query, '');
  assert.deepEqual(calls, [], 'view controls never call story or sprint routes');
});
