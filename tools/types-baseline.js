#!/usr/bin/env node
// @ts-check
// Baseline de tipos: a nenhum erro de tipo novo entra sem decisao registrada.
//
//   node tools/types-baseline.js            compara com o baseline e falha se houver erro novo
//   node tools/types-baseline.js --update   grava os erros atuais como novo baseline
//
// O baseline fica em quality/types-baseline.json, versionado: qualquer mudanca nele
// aparece no diff e explica por que a divida mudou.
const fs = require("fs");
const path = require("path");
const { runTsc } = require("./lib/tsc-runner");

const ROOT = path.resolve(__dirname, "..");
const BASELINE_FILE = path.join(ROOT, "quality", "types-baseline.json");

/**
 * @typedef {{ errors: number, files: number, items: Record<string, number>, checkedAt?: string, note?: string }} Baseline
 */

/** @returns {Baseline} */
function readBaseline() {
  try {
    const parsed = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8"));
    return { errors: Number(parsed.errors) || 0, files: Number(parsed.files) || 0, items: parsed.items || {}, checkedAt: parsed.checkedAt, note: parsed.note };
  } catch {
    return { errors: 0, files: 0, items: {} };
  }
}

/** @param {{ errors: number, files: number, items: Record<string, number>, note?: string }} data */
function writeBaseline(data) {
  fs.mkdirSync(path.dirname(BASELINE_FILE), { recursive: true });
  const payload = {
    checkedAt: new Date().toISOString().slice(0, 10),
    errors: data.errors,
    files: data.files,
    note: data.note || "Baseline de erros de tipo (JSDoc). Nenhum erro novo entra sem decisao registrada.",
    items: data.items,
  };
  fs.writeFileSync(BASELINE_FILE, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

/**
 * Counts each error by file, code and message. Line numbers are left out so that moving code is not a new error,
 * and the repository root is removed so that every worktree produces the same keys.
 * @param {string} output tsc output with --pretty false @param {string} [root]
 * @returns {Record<string, number>}
 */
function errorItems(output, root = ROOT) {
  /** TypeScript orders union members by type-id, which shifts when files are added: sort the string literals so the key is stable. */
  const sortLiteralUnions = (/** @type {string} */ message) =>
    message.replace(/"[^"\n]+"(?: \| "[^"\n]+")+/g, (run) => run.split(" | ").sort().join(" | "));
  const prefix = `${root.split(path.sep).join("/")}/`;
  /** @type {Record<string, number>} */
  const items = {};
  for (const line of output.split(/\r?\n/)) {
    const m = /^(.+?)\(\d+,\d+\): error (TS\d+): (.*)$/.exec(line);
    if (!m) continue;
    const key = sortLiteralUnions(`${m[1]} ${m[2]} ${m[3]}`.split(prefix).join(""));
    items[key] = (items[key] || 0) + 1;
  }
  return Object.fromEntries(Object.entries(items).sort(([a], [b]) => (a < b ? -1 : 1)));
}

/** @param {Record<string, number>} base @param {Record<string, number>} now @returns {string[]} one entry per new error */
function newErrors(base, now) {
  /** @type {Record<string, number>} */
  const known = {};
  for (const [key, n] of Object.entries(base)) known[stableKey(key)] = (known[stableKey(key)] || 0) + n;
  /** @type {Record<string, number>} */
  const current = {};
  for (const [key, n] of Object.entries(now)) current[stableKey(key)] = (current[stableKey(key)] || 0) + n;
  return Object.entries(current).flatMap(([key, n]) => Array(Math.max(0, n - (known[key] || 0))).fill(key));
}

/**
 * tsc prints a union of string literals in an order that depends on which files are in the program, so the same
 * error gets a new key when unrelated files are added. Sorting the members makes the key stable.
 * @param {string} key
 */
function stableKey(key) {
  return key.replace(/"[^"]*"(?: \| "[^"]*")+/g, (union) => union.split(" | ").sort().join(" | "));
}

function main() {
  const update = process.argv.includes("--update");
  const result = runTsc();
  if (result.status !== 0 && result.errors === 0) {
    console.error(`O verificador de tipos falhou sem listar erros:\n${result.output.slice(0, 2000)}`);
    process.exit(1);
  }
  const items = errorItems(result.output);

  if (update) {
    writeBaseline({ errors: result.errors, files: result.files.size, items });
    console.log(`Baseline de tipos atualizado: ${result.errors} erro(s) em ${result.files.size} arquivo(s).`);
    return;
  }

  const baseline = readBaseline();
  const added = newErrors(baseline.items, items);
  if (added.length) {
    console.error(`${added.length} erro(s) de tipo novo(s) (total ${result.errors}, baseline ${baseline.errors}):`);
    for (const key of added.slice(0, 20)) console.error(`  - ${key}`);
    console.error("Corrija, ou atualize o baseline (npm run types:baseline:update) com decisao registrada.");
    process.exit(1);
  }
  console.log(`Nenhum erro de tipo novo: ${result.errors} erro(s), baseline ${baseline.errors}.`);
}

module.exports = { readBaseline, writeBaseline, errorItems, newErrors, stableKey, BASELINE_FILE };

if (require.main === module) main();
