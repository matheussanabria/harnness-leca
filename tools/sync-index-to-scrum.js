#!/usr/bin/env node
'use strict';
// Mirrors the epic index into a project's Scrum board (EP-36.01).
//   node tools/sync-index-to-scrum.js --project <slug> [--apply] [--json] [--root <repo>]
// Default is a dry run. Exit 0 ok, 1 error, 2 usage, 4 project backed by a Jira snapshot.
const fs = require('node:fs');
const path = require('node:path');
const { resolveContext } = require('./lib/scrum-cli/context');
const { loadStoredProjectScrum } = require('../ui/server/services/project-scrum-persist');
const { migrateScrumData, writeJsonAtomic } = require('../ui/server/services/project-scrum-migration');
const { readIndex } = require('./lib/scrum-index-sync/read-index');
const { planSync } = require('./lib/scrum-index-sync/plan');

function parseArgs(argv) {
  const out = { apply: false, json: false, project: '', root: path.resolve(__dirname, '..') };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--apply') out.apply = true;
    else if (arg === '--json') out.json = true;
    else if (arg === '--project') out.project = argv[++i] || '';
    else if (arg === '--root') out.root = path.resolve(argv[++i] || '');
    else throw Object.assign(new Error(`Unknown argument: ${arg}`), { code: 2 });
  }
  if (!out.project) throw Object.assign(new Error('--project <slug> is required.'), { code: 2 });
  return out;
}

function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

function formatReport(report, applied) {
  const s = report.stories;
  return [
    applied ? 'APPLIED' : 'DRY RUN (nothing written; use --apply)',
    `epics: ${report.epics.created} created, ${report.epics.updated} updated, ${report.epics.unchanged} unchanged`,
    `stories: ${s.created.length} created, ${s.updated.length} updated, ${s.unchanged.length} unchanged`,
    `drift (${report.drift.length}):`,
    ...report.drift.map((d) => `  ${d.id}: index ${d.index}, card lane ${d.laneId}`),
    `orphans (${report.orphans.length}): ${report.orphans.join(', ')}`,
    `stories without epic (${report.withoutEpic.length}):`,
    ...report.withoutEpic.map((c) => `  ${c.key} ${c.title}`),
  ].join('\n');
}

function applyPlan(ctx, index) {
  const file = path.join(ctx.projectDir, 'scrum.json');
  // Re-read right before writing: the server also writes this file without a lock.
  const fresh = planSync(loadStoredProjectScrum(ctx.slug, ctx.projectDir, ctx.repoRoot), index);
  const backup = path.join(ctx.projectDir, `scrum.backup-${stamp()}.json`);
  fs.copyFileSync(file, backup, fs.constants.COPYFILE_EXCL);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  writeJsonAtomic(file, migrateScrumData({ ...raw, epics: fresh.epics, stories: fresh.stories }).data);
  return { report: fresh.report, backup };
}

function main(argv) {
  const args = parseArgs(argv);
  const ctx = resolveContext(args.project);
  if (fs.existsSync(path.join(ctx.repoRoot, 'doc', 'scrum', '_jira-dis.json'))) {
    const message = `Project '${ctx.slug}' uses a Jira snapshot (doc/scrum/_jira-dis.json); refusing to sync.`;
    throw Object.assign(new Error(message), { code: 4 });
  }
  if (!fs.existsSync(path.join(ctx.projectDir, 'scrum.json'))) throw new Error(`No scrum.json for '${ctx.slug}'.`);
  const index = readIndex(args.root);
  let { report } = planSync(loadStoredProjectScrum(ctx.slug, ctx.projectDir, ctx.repoRoot), index);
  let backup = null;
  if (args.apply) ({ report, backup } = applyPlan(ctx, index));
  console.log(args.json
    ? JSON.stringify({ applied: args.apply, backup, ...report }, null, 2)
    : formatReport(report, args.apply));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`sync-index-to-scrum: ${error.message}`);
  process.exit(error.code === 2 || error.code === 4 ? error.code : 1);
}
