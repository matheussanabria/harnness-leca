'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const js = path.join(__dirname, '..', 'ui', 'public', 'js');
const load = (...parts) => import(pathToFileURL(path.join(js, ...parts)).href);

test('jira markup: bold, rules, code, mentions, attachments and images become readable markdown', async () => {
  const { jiraToMarkdown } = await load('shared', 'jira-markup.js');
  const out = jiraToMarkdown('O registro {*}nao deve interferir{*}.\n----\nVer {{proxima-entrega.ts}} e !screenshot-3.png|thumbnail!\n[~bruno.feroleto] [^dados.zip] h2. Titulo');
  assert.match(out, /\*\*nao deve interferir\*\*/);
  assert.match(out, /\n---\n/);
  assert.match(out, /`proxima-entrega\.ts`/);
  assert.match(out, /\(imagem: screenshot-3\.png\)/);
  assert.ok(!out.includes('[~') && !out.includes('{*}') && !out.includes('thumbnail'));
  assert.equal(jiraToMarkdown('a - b - c'), 'a - b - c', 'plain hyphens stay');
  assert.equal(jiraToMarkdown('* item um\n* item dois'), '* item um\n* item dois', 'bullets stay');
});

test('detail panel: latest comment open, earlier ones folded, content rendered without raw markup', async () => {
  const { detailHtml } = await load('office', 'scrum-board', 'scrum-board-sprint-view.js');
  const comments = [
    { author: { displayName: 'Ana' }, created: '2026-11-17T10:00:00.000-03:00', body: 'primeiro' },
    { author: { displayName: 'Bruno', emailAddress: 'x@y.z' }, created: '2026-12-02T10:00:00.000-03:00', body: '*1. A tela mostra as datas um dia antes.* Veja {{proxima-entrega.ts}}.\n!print.png|thumbnail!' },
  ];
  const story = { id: 's', key: 'DIS-443', title: 'T', laneId: 'l', description: 'Nao deve {*}interferir{*}\n----', acceptanceCriteria: [{ label: 'Criterio 1', content: 'cada medicamento {*}cronograma{*}' }], comments };
  const html = detailHtml({ lanes: [{ id: 'l', name: 'L' }], sprints: [], epics: [] }, story, null, false, false);
  assert.match(html, /Comentarios \(2\)/);
  assert.ok(html.indexOf('Bruno') < html.indexOf('Ana'), 'latest first');
  assert.match(html, /is-latest/);
  assert.match(html, /<details class="sb-earlier">/);
  assert.match(html, /<b>1\. A tela mostra as datas um dia antes\.<\/b>/);
  assert.ok(!html.includes('{*}') && !html.includes('x@y.z') && !html.includes('thumbnail'));
  assert.match(html, /<b>interferir<\/b>/);
  assert.ok(!detailHtml({ lanes: [], sprints: [], epics: [] }, { id: 's', key: 'K', title: 'T', laneId: 'l' }, null, false, false).includes('Comentarios'), 'no comments, no section');
});
