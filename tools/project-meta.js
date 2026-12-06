#!/usr/bin/env node
'use strict';
// Project metadata CLI (EP-22.06).
//   node tools/project-meta.js seed [--dry-run] [--yes]
// seed fills the category of projects that have none, from tools/lib/project-meta-seed.json. Tags, flags and existing
// categories are never touched. Without --yes it only prints the plan; --dry-run wins over --yes.
// Exit 0 ok, 1 a write failed, 2 usage or table error. HARNESS_PROJECTS_DIR and HARNESS_ROOT point it at another folder.
const fs = require('node:fs');
const path = require('node:path');
const { listMeta, readTaxonomy, writeMeta } = require('../ui/server/services/project-meta.service');
const { readTable, planSeed, formatPlan } = require('./lib/project-meta-seed-plan');

const SEED_FILE = path.join(__dirname, 'lib', 'project-meta-seed.json');
const USAGE = 'Usage: node tools/project-meta.js seed [--dry-run] [--yes]';
const fail = (/** @type {string} */ message, code = 2) => Object.assign(new Error(message), { code });

/** @param {string[]} argv */
function parseArgs(argv) {
  const [command, ...flags] = argv;
  if (command !== 'seed') throw fail(command ? `Unknown command: ${command}\n${USAGE}` : USAGE);
  const out = { dryRun: false, yes: false };
  for (const flag of flags) {
    if (flag === '--dry-run') out.dryRun = true;
    else if (flag === '--yes') out.yes = true;
    else throw fail(`Unknown argument: ${flag}\n${USAGE}`);
  }
  return out;
}

/** @param {{ dryRun: boolean, yes: boolean }} options @param {(text: string) => void} print @returns {number} exit code */
function seed(options, print) {
  let table;
  try { table = JSON.parse(fs.readFileSync(SEED_FILE, 'utf8')); } catch { throw fail(`Cannot read ${SEED_FILE}.`); }
  const read = readTable(table, readTaxonomy().categories);
  if (!read.ok) throw fail(`Seed table rejected:\n  ${read.errors.join('\n  ')}`);
  const plan = planSeed(read.byslug, listMeta());
  if (!options.yes || options.dryRun) {
    print(`${formatPlan(plan, false)}\nNothing written${options.dryRun ? ' (--dry-run)' : '; add --yes to apply'}.`);
    return 0;
  }
  let failed = 0;
  for (const row of plan) {
    if (row.action !== 'set') continue;
    try {
      writeMeta(row.slug, { category: row.category });
    } catch (error) {
      failed += 1;
      row.action = 'invalid';
      print(`  ${row.slug}: write failed (${/** @type {Error} */ (error).message})`);
    }
  }
  print(formatPlan(plan, true));
  return failed ? 1 : 0;
}

if (require.main === module) {
  try {
    process.exitCode = seed(parseArgs(process.argv.slice(2)), (text) => console.log(text));
  } catch (error) {
    console.error(/** @type {Error} */ (error).message);
    process.exitCode = /** @type {any} */ (error).code === 2 ? 2 : 1;
  }
}

module.exports = { parseArgs, seed };
