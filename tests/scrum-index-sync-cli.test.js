'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const cli = path.join(__dirname, '..', 'tools', 'sync-index-to-scrum.js');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'index-sync-'));
const projects = path.join(tmp, 'projects');
const indexRoot = path.join(tmp, 'index-root');
const jiraRepo = path.join(tmp, 'jira-repo');

fs.mkdirSync(path.join(indexRoot, 'docs', 'harness-evolution'), { recursive: true });
fs.writeFileSync(path.join(indexRoot, 'docs', 'harness-evolution', '00-index.md'), [
  '## 1. Epicos',
  '| [EP-01](02-epics/EP-01-x/README.md) | First epic | P0 | Done | 1/2 |',
  '### EP-01 First (1/2)',
  '- [x] 01.01 Done one',
  '- [ ] 01.02 Open one',
].join('\n'));
fs.mkdirSync(path.join(jiraRepo, 'doc', 'scrum'), { recursive: true });
fs.writeFileSync(path.join(jiraRepo, 'doc', 'scrum', '_jira-dis.json'), '[]');

const BOARD = {
  schemaVersion: 2,
  activeSprintId: null,
  sprints: [],
  epics: [{ id: 'EPIC-1', title: 'Keep', color: '#000' }],
  stories: [],
};
function makeProject(slug, repo) {
  const dir = path.join(projects, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'scrum.json'), JSON.stringify(BOARD, null, 2));
  if (repo) fs.writeFileSync(path.join(dir, 'mcp.json'), JSON.stringify({ repo }));
  return path.join(dir, 'scrum.json');
}
function run(...args) {
  const env = { ...process.env, HARNESS_PROJECTS_DIR: projects };
  delete env.GIT_DIR;
  delete env.GIT_INDEX_FILE;
  const r = spawnSync(process.execPath, [cli, ...args, '--root', indexRoot], { env, encoding: 'utf8' });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

test('CP-06 a project with a Jira snapshot is refused and the file is unchanged', () => {
  const file = makeProject('jira', jiraRepo);
  const before = fs.readFileSync(file, 'utf8');
  const result = run('--project', 'jira', '--apply');
  assert.equal(result.code, 4);
  assert.match(result.err, /Jira snapshot/);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  assert.equal(fs.readdirSync(path.dirname(file)).filter((f) => f.includes('backup')).length, 0);
});

test('CP-07 dry run writes nothing; --apply writes, backs up and is idempotent', () => {
  const file = makeProject('plain', null);
  const dir = path.dirname(file);
  const before = fs.readFileSync(file, 'utf8');

  const dry = run('--project', 'plain', '--json');
  assert.equal(dry.code, 0, dry.err);
  assert.equal(JSON.parse(dry.out).stories.created.length, 2);
  assert.equal(fs.readFileSync(file, 'utf8'), before);

  const applied = run('--project', 'plain', '--apply', '--json');
  assert.equal(applied.code, 0, applied.err);
  const board = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(board.stories.length, 2);
  assert.equal(board.schemaVersion, 2);
  assert.ok(board.epics.some((e) => e.id === 'EP-01'));
  assert.ok(board.epics.some((e) => e.id === 'EPIC-1'));
  assert.equal('transitionHistory' in board, false);
  const backups = fs.readdirSync(dir).filter((f) => /^scrum\.backup-\d{8}-\d{6}\.json$/.test(f));
  assert.equal(backups.length, 1);
  assert.equal(fs.readFileSync(path.join(dir, backups[0]), 'utf8'), before);

  const again = JSON.parse(run('--project', 'plain', '--json').out);
  assert.equal(again.changes, 0);
});

test('--project is required', () => {
  assert.equal(run().code, 2);
});
