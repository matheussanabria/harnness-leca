'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum-cli-'));
fs.mkdirSync(path.join(root, 'demo'));
const cli = path.join(__dirname, '..', 'tools', 'scrum.js');
const run = (...args) => {
  const r = spawnSync(process.execPath, [cli, ...args, '--project', 'demo'], { env: { ...process.env, HARNESS_PROJECTS_DIR: root }, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
};
const AGENT = ['--actor', 'agent:codex:run1'];
const HUMAN = ['--actor', 'human:matheus'];

test('writes require a well-formed actor', () => {
  assert.equal(run('story', 'capture', '--title', 'No actor').code, 1);
  assert.match(run('story', 'capture', '--title', 'Bad', '--actor', 'bot').err, /Actor invalido/);
});

test('agent captures a draft, list shows it, duplicates are flagged', () => {
  const made = JSON.parse(run('story', 'capture', '--title', 'Export report as CSV', ...AGENT).out);
  assert.equal(made.story.maturity, 'draft');
  assert.equal(made.story.sprintId, null);
  const listed = JSON.parse(run('story', 'list', '--maturity', 'draft').out);
  assert.equal(listed.length, 1);
  const again = JSON.parse(run('story', 'capture', '--title', 'Export report as CSV', ...AGENT).out);
  assert.ok(again.candidates.length >= 1);
});

test('agents cannot mark ready or finish; an allowed move records the actor', () => {
  const draft = JSON.parse(run('story', 'list', '--maturity', 'draft').out)[0];
  const id = draft.id;
  assert.equal(draft.laneId, 'pronto-para-dev');
  assert.equal(run('story', 'maturity', id, 'ready', ...AGENT).code, 3);
  assert.equal(run('story', 'move', id, '--to', 'concluido', ...AGENT).code, 3);
  const moved = run('story', 'move', id, '--to', 'em-desenvolvimento', ...AGENT);
  assert.equal(moved.code, 0, moved.err);
  const file = JSON.parse(fs.readFileSync(path.join(root, 'demo', 'scrum.json'), 'utf8'));
  assert.equal(file.transitionHistory.at(-1).actor, 'agent:codex:run1');
  assert.equal(run('story', 'update', id, '--json', '{"status":"x"}', ...HUMAN).code, 1);
});

test('link stores a validated ledger id; bad ids and missing actors are refused', () => {
  const id = JSON.parse(run('story', 'list').out)[0].id;
  assert.equal(run('story', 'link', id, '--ledger', 'EP-19.03').code, 1, 'actor required');
  assert.equal(run('story', 'link', id, '--ledger', '../x', ...AGENT).code, 1);
  const linked = JSON.parse(run('story', 'link', id, '--ledger', 'EP-19.03', ...AGENT).out);
  assert.equal(linked.ledgerId, 'EP-19.03');
  assert.equal(JSON.parse(run('story', 'get', id).out).ledgerId, 'EP-19.03');
});

test('done-check lists open items, accepts na with a reason and exits 0 only when all are done', () => {
  const id = JSON.parse(run('story', 'list').out)[0].id;
  const none = run('story', 'done-check', id);
  assert.equal(none.code, 3);
  assert.equal(JSON.parse(none.out).open, 7);
  const patch = JSON.stringify({ acceptanceCriteria: ['Paste attaches the image'] });
  assert.equal(run('story', 'update', id, '--json', patch, ...AGENT).code, 0);
  const noReason = run('story', 'done-check', id, '--tests', 'pass', '--lint', 'na', '--browser', 'pass', '--map', 'pass', '--commit', 'awaiting-user', '--stages', 'na:test');
  assert.equal(noReason.code, 3);
  assert.equal(JSON.parse(noReason.out).open, 2);
  const full = run('story', 'done-check', id, '--tests', 'pass', '--lint', 'na:biome ignores path', '--browser', 'pass', '--map', 'pass', '--commit', 'abc1234', '--stages', 'na:no dossier in this test');
  assert.equal(full.code, 0, full.err);
  assert.equal(JSON.parse(full.out).ready, true);
});

test('CP-02 CP-03 done-check by ledger id reads the dossiers of --dossiers; a missing folder is an error', () => {
  const made = JSON.parse(run('story', 'capture', '--title', 'Diagram panel', ...AGENT).out);
  const id = made.story.id;
  assert.equal(run('story', 'link', id, '--ledger', 'EP-21.14', ...AGENT).code, 0);
  assert.equal(run('story', 'update', id, '--json', '{"acceptanceCriteria":["Panel writes code"]}', ...AGENT).code, 0);
  const dossiers = path.join(root, 'dossiers');
  fs.mkdirSync(path.join(dossiers, 'panel'), { recursive: true });
  const status = ['---', 'story: EP-21.14', '---', '| Stage | Status | Reason | File | Note |', '|---|---|---|---|---|', '| Tests (tests) | done | | t | |', '| Review (review) | open | | | |', ''].join('\n');
  fs.writeFileSync(path.join(dossiers, 'panel', '_status.md'), status);
  const evidence = ['--tests', 'pass', '--lint', 'pass', '--browser', 'pass', '--map', 'pass', '--commit', 'abc1234'];

  const without = run('story', 'done-check', 'EP-21.14', ...evidence);
  assert.equal(without.code, 3);
  assert.match(without.out, /no dossier for this story in /, 'it says where it looked');

  const found = run('story', 'done-check', 'EP-21.14', ...evidence, '--dossiers', dossiers);
  assert.equal(found.code, 3, found.err);
  const result = JSON.parse(found.out);
  assert.deepEqual(result.items.filter((i) => !i.done).map((i) => i.item), ['Stage Review (review)']);

  const missing = run('story', 'done-check', 'EP-21.14', '--dossiers', path.join(root, 'nowhere'));
  assert.equal(missing.code, 1);
  assert.match(missing.err, /--dossiers: folder not found/);

  const twin = JSON.parse(run('story', 'capture', '--title', 'Another one entirely', ...AGENT).out);
  run('story', 'link', twin.story.id, '--ledger', 'EP-21.14', ...AGENT);
  assert.match(run('story', 'get', 'EP-21.14').err, /is linked to 2 stories/);
});
