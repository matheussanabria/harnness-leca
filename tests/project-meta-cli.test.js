'use strict';
// EP-22.06: tools/project-meta.js seed (docs/features/projects-tab/02-bdd.feature, CP-17 and CP-18).
// Everything runs on a temporary harness root and projects folder; the real projects/ is never read or written.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO = path.join(__dirname, '..');
const CLI = path.join(REPO, 'tools', 'project-meta.js');
const SEED = JSON.parse(fs.readFileSync(path.join(REPO, 'tools', 'lib', 'project-meta-seed.json'), 'utf8'));
const TAXONOMY = JSON.parse(fs.readFileSync(path.join(REPO, 'global', 'project-taxonomy.json'), 'utf8'));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'project-meta-cli-'));
const projects = path.join(tmp, 'projects');
fs.mkdirSync(path.join(tmp, 'global'), { recursive: true });
fs.writeFileSync(path.join(tmp, 'global', 'project-taxonomy.json'), JSON.stringify(TAXONOMY));
test.after(() => fs.rmSync(tmp, { recursive: true, force: true }));

const metaFile = (slug) => path.join(projects, slug, 'project-meta.json');
const meta = (slug, extra) => {
  fs.mkdirSync(path.join(projects, slug), { recursive: true });
  if (extra) fs.writeFileSync(metaFile(slug), JSON.stringify({ schema: 1, category: null, tags: [], pinned: false, archived: false, updatedAt: null, ...extra }));
};
const read = (slug) => JSON.parse(fs.readFileSync(metaFile(slug), 'utf8'));
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, HARNESS_ROOT: tmp, HARNESS_PROJECTS_DIR: projects } });
const snapshot = () => fs.readdirSync(projects).map((slug) => `${slug}:${fs.existsSync(metaFile(slug)) ? fs.readFileSync(metaFile(slug), 'utf8') : '-'}`).join('\n');

test('CP-17: seed fills only projects without a category, never touches tags, and needs --yes', () => {
  meta('meu-gtd'); // no project-meta.json at all
  meta('harness-leca', { tags: ['ia', 'cli'], pinned: true }); // category empty, tags and flag must survive
  meta('minha-rotina', { category: 'trabalho', tags: ['rotina'] }); // already classified: the table says pessoal, the file wins
  meta('dai', undefined);
  fs.writeFileSync(metaFile('dai'), '{ not json'); // broken file: left alone
  meta('inbox'); // decided to stay without category
  meta('projeto-novo'); // not in the table
  const before = snapshot();

  const preview = run('seed');
  assert.equal(preview.status, 0, preview.stderr);
  assert.match(preview.stdout, /meu-gtd\s+will set -> pessoal/);
  assert.match(preview.stdout, /harness-leca\s+will set -> plataforma-ia/);
  assert.match(preview.stdout, /minha-rotina\s+keeps its category \(trabalho\)/);
  assert.match(preview.stdout, /dai\s+skipped \(project-meta.json is invalid/);
  assert.match(preview.stdout, /inbox\s+stays without category/);
  assert.match(preview.stdout, /projeto-novo\s+not in the table/);
  assert.match(preview.stdout, /Nothing written; add --yes to apply/);
  assert.equal(snapshot(), before, 'without --yes nothing is written');

  const dry = run('seed', '--dry-run');
  assert.equal(dry.status, 0, dry.stderr);
  assert.match(dry.stdout, /\(--dry-run\)/);
  assert.equal(run('seed', '--dry-run', '--yes').status, 0);
  assert.equal(snapshot(), before, '--dry-run wins even with --yes');

  const applied = run('seed', '--yes');
  assert.equal(applied.status, 0, applied.stderr);
  assert.match(applied.stdout, /2 project\(s\) updated/);
  assert.equal(read('meu-gtd').category, 'pessoal');
  assert.deepEqual([read('harness-leca').category, read('harness-leca').tags, read('harness-leca').pinned], ['plataforma-ia', ['ia', 'cli'], true], 'tags and flags untouched');
  assert.deepEqual([read('minha-rotina').category, read('minha-rotina').tags], ['trabalho', ['rotina']], 'an existing category is never overwritten');
  assert.equal(fs.readFileSync(metaFile('dai'), 'utf8'), '{ not json', 'a broken file is not replaced');
  assert.equal(fs.existsSync(metaFile('inbox')), false);
  assert.equal(fs.existsSync(metaFile('projeto-novo')), false);

  const after = snapshot();
  const again = run('seed', '--yes');
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /0 project\(s\) updated/);
  assert.equal(snapshot(), after, 'a second run changes nothing');
});

test('CP-17: seed rejects unknown commands and flags with exit 2', () => {
  assert.equal(run().status, 2);
  assert.equal(run('wipe').status, 2);
  const bad = run('seed', '--force');
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /Unknown argument: --force/);
});

test('CP-18: the seed table holds the accepted decisions and only taxonomy categories', () => {
  const where = {};
  for (const [category, slugs] of Object.entries(SEED.categories)) for (const slug of slugs) where[slug] = category;
  for (const slug of ['plataforma', 'openlab-2', 'lovable', 'cerebro-digital']) assert.equal(where[slug], 'plataforma-ia', slug);
  assert.equal(where['saude-dispensacao-legado'], 'trabalho');
  assert.equal(where.inbox, undefined, 'inbox has no category');
  assert.deepEqual(SEED.withoutCategory, ['inbox']);
  const known = TAXONOMY.categories.map((c) => c.id);
  assert.ok(Object.keys(SEED.categories).every((c) => known.includes(c)), 'every category is in the taxonomy');
  const all = [...Object.values(SEED.categories).flat(), ...SEED.withoutCategory];
  assert.equal(new Set(all).size, all.length, 'no project listed twice');
  assert.equal(where['afiliacao-digital'], 'negocios', 'user decision 2026-12-02');
  assert.equal(where['ai-fluency-course'], 'pessoal', 'user decision 2026-12-02');
  assert.ok(!all.includes('_pessoal'), '_pessoal is reserved and never classified');
});

test('CP-18: a table with an unknown category or a repeated project is refused before anything is written', () => {
  const { readTable } = require('../tools/lib/project-meta-seed-plan');
  const bad = readTable({ categories: { inventada: ['a'], pessoal: ['b'], trabalho: ['b'] } }, TAXONOMY.categories);
  assert.equal(bad.ok, false);
  assert.match(bad.errors.join('\n'), /"inventada" is not in the taxonomy/);
  assert.match(bad.errors.join('\n'), /b appears more than once/);
});
