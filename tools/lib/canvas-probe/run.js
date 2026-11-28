// @ts-check
"use strict";
// Runs one scenario against a model and turns the answers into a result row. The model call and the validator are
// injected, so the unit tests drive this with canned answers. For a diagram, an answer that does not parse is sent back
// ONCE with the same message the island sends (EP-21.05), which is what "after one repair" means in the report.
const { buildPrompt, buildRepairPrompt } = require("./prompts");
const { judge } = require("./judge");
const { judgeDiagram } = require("./diagram-judge");
const { stateOf } = require("./scenarios-diagram");

/** @typedef {{ input: number, output: number, reasoning: number, cacheRead: number, cost: number } | null} Usage */
const addUsage = (/** @type {Usage} */ a, /** @type {Usage} */ b) =>
  !a ? b : !b ? a : { input: a.input + b.input, output: a.output + b.output, reasoning: a.reasoning + b.reasoning, cacheRead: a.cacheRead + b.cacheRead, cost: a.cost + b.cost };

/** @param {(req: any) => { text: string, usage: Usage }} ask @param {any} request */
function timed(ask, request) {
  const started = Date.now();
  const { text, usage } = ask(request);
  return { text, usage, ms: Date.now() - started };
}

/**
 * @param {{ env: any, ask: Function, model: string, scenario: any, run: number, repair?: boolean, allowPaid?: boolean, engine?: string }} args
 */
async function runDiagram({ env, ask, model, scenario, run, repair = true, allowPaid = false, engine = "opencode" }) {
  const prompt = buildPrompt(env, { ...scenario, state: stateOf(scenario) });
  const base = { model, scenario: scenario.id, family: scenario.family, size: scenario.size, run };
  try {
    const first = timed(ask, { engine, model, prompt, allowPaid });
    const v1 = await judgeDiagram(env, scenario, first.text);
    const row = { ...base, verdict: v1.verdict, codes: v1.codes, first: { verdict: v1.verdict, codes: v1.codes }, repaired: false, afterRepair: null, ms: first.ms, usage: first.usage, details: v1.details };
    if (!repair || !v1.codes.includes("PARSE_ERROR")) return row;
    const message = env.repairMessage({ status: "invalid", after: v1.details.source, message: v1.details.message, line: v1.details.line, explanation: "", notes: [] });
    const second = timed(ask, { engine, model, prompt: buildRepairPrompt(env, prompt, first.text, message), allowPaid });
    const v2 = await judgeDiagram(env, scenario, second.text);
    return { ...row, verdict: v2.verdict, codes: v2.codes, repaired: true, afterRepair: { verdict: v2.verdict, codes: v2.codes }, ms: first.ms + second.ms, usage: addUsage(first.usage, second.usage) };
  } catch (error) {
    return { ...base, verdict: "FAIL", codes: [], first: { verdict: "FAIL", codes: [] }, repaired: false, afterRepair: null, error: String(/** @type {Error} */ (error).message || error).slice(0, 200) };
  }
}

/** The 14 older mind-map and board scenarios (P-109). @param {{ env: any, ask: Function, model: string, scenario: any, run: number, allowPaid?: boolean, engine?: string }} args */
async function runLegacy({ env, ask, model, scenario, run, allowPaid = false, engine = "opencode" }) {
  const base = { model, scenario: scenario.id, family: scenario.kind, size: null, run };
  try {
    const got = timed(ask, { engine, model, prompt: buildPrompt(env, scenario), allowPaid });
    const verdict = judge(env, scenario, got.text);
    return { ...base, ...verdict, first: { verdict: verdict.verdict, codes: verdict.codes }, repaired: false, afterRepair: null, ms: got.ms, usage: got.usage };
  } catch (error) {
    return { ...base, verdict: "FAIL", codes: [], first: { verdict: "FAIL", codes: [] }, repaired: false, afterRepair: null, error: String(/** @type {Error} */ (error).message || error).slice(0, 200) };
  }
}

/**
 * Stops a run when the engine keeps failing (a usage limit or an outage): further calls only spend quota and time.
 * `record` returns true once `max` rows IN A ROW ended in a call error.
 * @param {number} max
 */
function createErrorBreaker(max) {
  let streak = 0;
  return {
    record: (/** @type {{ error?: string }} */ row) => {
      streak = row.error ? streak + 1 : 0;
      return streak >= max;
    },
  };
}

module.exports = { runDiagram, runLegacy, addUsage, timed, createErrorBreaker };