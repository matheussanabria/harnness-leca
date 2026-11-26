// @ts-check
"use strict";
// Task -> tier -> executor routing. Reads routing-matrix.json (same folder); classification reuses the SDLC keywords of
// tools/lib/hia/combo-map.js and adds the cheapest classes (script, lookup) plus "surgical".
const fs = require("fs");
const path = require("path");
const { classifyTask } = require("../hia/combo-map");

const MATRIX_PATH = path.join(__dirname, "routing-matrix.json");

// Checked before the SDLC keywords: these never need a model that reasons.
/** @type {Array<[string, RegExp]>} */
const PRE_RULES = [
  ["script", /\b(rode|rodar|execute|executar|run)\b.*\b(npm|node|git|script|comando|command|test|build)\b|^\s*(npm|node|git|npx)\s/],
  ["lookup", /\b(onde (est[aá]|fica)|localize|find where|qual arquivo|which file|liste os arquivos)\b/],
  ["surgical", /\b(renomeie|rename|typo|erro de digita|troque o texto|pontual|one-line|uma linha)\b/],
];

/** @param {string} [file] */
function loadMatrix(file = MATRIX_PATH) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

/** @param {string} prompt @returns {string} */
function classify(prompt) {
  const text = String(prompt || "").toLowerCase();
  for (const [type, re] of PRE_RULES) if (re.test(text)) return type;
  return classifyTask(text);
}

/**
 * @param {string} prompt
 * @param {{ matrix?: any }} [opts]
 */
function route(prompt, opts = {}) {
  const matrix = opts.matrix || loadMatrix();
  const type = classify(prompt);
  const entry = matrix.tasks[type] || matrix.tasks.general;
  const tier = matrix.tiers[entry.tier];
  const fallback = entry.fallback ? { tier: entry.fallback, claude: matrix.tiers[entry.fallback].claude } : null;
  return { type, tier: entry.tier, label: tier.label, executor: entry.executor, claude: tier.claude, limit: entry.limit, fallback };
}

/** Problems that make the matrix unsafe to use: unknown tier, broken fallback, missing general entry. @param {any} matrix */
function validate(matrix) {
  const errors = [];
  if (!matrix.tasks || !matrix.tasks.general) errors.push("missing tasks.general");
  for (const [name, t] of Object.entries(matrix.tasks || {})) {
    if (!matrix.tiers[t.tier]) errors.push(`${name}: unknown tier ${t.tier}`);
    if (t.fallback && !matrix.tiers[t.fallback]) errors.push(`${name}: unknown fallback ${t.fallback}`);
    if (!t.executor || !t.limit) errors.push(`${name}: executor and limit are required`);
  }
  return errors;
}

module.exports = { loadMatrix, classify, route, validate, MATRIX_PATH };
