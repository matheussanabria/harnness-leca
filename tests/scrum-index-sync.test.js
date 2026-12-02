'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { parseEpics, toStories } = require('../tools/lib/scrum-index-sync/read-index');
const { planSync } = require('../tools/lib/scrum-index-sync/plan');

const INDEX_TEXT = [
  '| [EP-01](02-epics/EP-01-x/README.md) | First epic | P0 | Done | 1/2 |',
  '### EP-01 First (1/2)',
  '### EP-02 Heading only (0/1)',
].join('\n');

const index = {
  epics: parseEpics(INDEX_TEXT),
  stories: toStories({
    'EP-01.01': { id: 'EP-01.01', epic: 'EP-01', title: 'Done one', status: 'done', document: '02-epics/EP-01-x/01.01-a.md' },
    'EP-01.02': { id: 'EP-01.02', epic: 'EP-01', title: 'Open one', status: 'planned', document: null },
    'EP-02.01': { id: 'EP-02.01', epic: 'EP-02', title: 'Other', status: 'planned', document: '02-epics/EP-02-y/02.01-b.md' },
  }),
};
const empty = () => ({ epics: [], stories: [] });

test('parseEpics reads the table row and heading-only epics', () => {
  assert.deepEqual(index.epics.map((e) => e.id), ['EP-01', 'EP-02']);
  assert.equal(index.epics[0].priority, 'P0');
  assert.equal(index.epics[1].readme, null);
});

test('CP-01 creates missing epics and stories with the right lane and status', () => {
  const { epics, stories, report } = planSync(empty(), index, '2026-01-01T00:00:00.000Z');
  assert.equal(epics.length, 2);
  assert.match(epics[0].description, /P0/);
  assert.equal(report.stories.created.length, 3);
  const done = stories.find((s) => s.key === 'EP-01.01');
  assert.equal(done.id, 'ep-01-01');
  assert.equal(done.laneId, 'concluido');
  assert.equal(done.status, 'done');
  assert.equal(done.origin, 'index-import');
  assert.equal(done.sprintId, null);
  assert.equal(done.description, 'docs/harness-evolution/02-epics/EP-01-x/01.01-a.md');
  const open = stories.find((s) => s.key === 'EP-01.02');
  assert.deepEqual([open.laneId, open.status, open.maturity], ['backlog', 'todo', 'draft']);
});

test('CP-02 a second run changes nothing', () => {
  const first = planSync(empty(), index);
  const second = planSync({ epics: first.epics, stories: first.stories }, index);
  assert.equal(second.report.changes, 0);
  assert.deepEqual(second.stories, first.stories);
  assert.deepEqual(second.epics, first.epics);
});

test('CP-03 an existing card keeps lane, sprint, points and maturity; matches by key when no ledgerId', () => {
  const card = {
    id: 'us-9', key: 'EP-01.02', title: 'Old title', description: 'my own notes', epicId: null,
    laneId: 'em-desenvolvimento', sprintId: 'sp-1', points: 5, maturity: 'ready', assignee: 'ana',
  };
  const { stories, report } = planSync({ epics: [], stories: [card] }, index);
  const kept = stories.find((s) => s.id === 'us-9');
  assert.equal(kept.title, 'Open one');
  assert.equal(kept.epicId, 'EP-01');
  assert.equal(kept.description, 'my own notes');
  assert.deepEqual(
    [kept.laneId, kept.sprintId, kept.points, kept.maturity, kept.assignee],
    ['em-desenvolvimento', 'sp-1', 5, 'ready', 'ana'],
  );
  assert.deepEqual(report.stories.updated, ['EP-01.02']);
  assert.equal(stories.filter((s) => s.key === 'EP-01.02').length, 1);
});

test('CP-04 status divergence is reported and the card does not move', () => {
  const stored = {
    epics: [],
    stories: [
      { id: 'a', key: 'x', ledgerId: 'EP-01.01', title: 'Done one', epicId: 'EP-01', laneId: 'backlog' },
      { id: 'b', key: 'y', ledgerId: 'EP-01.02', title: 'Open one', epicId: 'EP-01', laneId: 'concluido' },
    ],
  };
  const { stories, report } = planSync(stored, index);
  assert.deepEqual(report.drift, [
    { id: 'EP-01.01', index: 'done', laneId: 'backlog' },
    { id: 'EP-01.02', index: 'open', laneId: 'concluido' },
  ]);
  assert.equal(stories.find((s) => s.id === 'a').laneId, 'backlog');
  assert.equal(stories.find((s) => s.id === 'b').laneId, 'concluido');
});

test('CP-05 an orphan import is reported and never deleted; cards without epic are listed', () => {
  const stored = {
    epics: [],
    stories: [
      { id: 'ep-09-09', key: 'EP-09.09', ledgerId: 'EP-09.09', title: 'Gone', epicId: 'EP-09', origin: 'index-import', laneId: 'backlog' },
      { id: 'loose', key: 'L', title: 'No epic', epicId: null, laneId: 'backlog' },
    ],
  };
  const { stories, report } = planSync(stored, index);
  assert.deepEqual(report.orphans, ['EP-09.09']);
  assert.ok(stories.some((s) => s.id === 'ep-09-09'));
  assert.deepEqual(report.withoutEpic.map((c) => c.id), ['loose']);
});

test('non EP epics are left alone', () => {
  const stored = { epics: [{ id: 'EPIC-1', title: 'Keep', color: '#000' }], stories: [] };
  const { epics } = planSync(stored, index);
  assert.deepEqual(epics[0], { id: 'EPIC-1', title: 'Keep', color: '#000' });
});
