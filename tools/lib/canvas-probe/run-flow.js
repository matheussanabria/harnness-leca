// @ts-check
"use strict";
// Runs one flow scenario against a model (EP-21.10), like `runDiagram`: an answer the review plan refuses is sent back
// ONCE with the message the island sends by itself, which is what "after one repair" means in the report.
const { buildPrompt, buildRepairPrompt } = require("./prompts");
const { judgeFlow } = require("./flow-judge");
const { stateOf } = require("./scenarios-flow");
const { addUsage, timed } = require("./run");

/** @param {{ env: any, ask: Function, model: string, scenario: any, run: number, repair?: boolean, allowPaid?: boolean, engine?: string }} args */
async function runFlow({ env, ask, model, scenario, run, repair = true, allowPaid = false, engine = "opencode" }) {
  const prompt = buildPrompt(env, { ...scenario, state: stateOf(env, scenario) });
  const base = { model, scenario: scenario.id, family: scenario.family, size: scenario.size, run };
  try {
    const first = timed(ask, { engine, model, prompt, allowPaid });
    const v1 = await judgeFlow(env, scenario, first.text);
    const row = { ...base, verdict: v1.verdict, codes: v1.codes, first: { verdict: v1.verdict, codes: v1.codes }, repaired: false, afterRepair: null, ms: first.ms, usage: first.usage, details: v1.details };
    if (!repair || !v1.codes.includes("PARSE_ERROR")) return row;
    const d = /** @type {any} */ (v1.details);
    const message = env.flowRepairMessage({ status: "invalid", errors: d.errors, blocks: d.blocks, explanation: "" });
    const second = timed(ask, { engine, model, prompt: buildRepairPrompt(env, prompt, first.text, message), allowPaid });
    const v2 = await judgeFlow(env, scenario, second.text);
    return { ...row, verdict: v2.verdict, codes: v2.codes, repaired: true, afterRepair: { verdict: v2.verdict, codes: v2.codes }, ms: first.ms + second.ms, usage: addUsage(first.usage, second.usage) };
  } catch (error) {
    return { ...base, verdict: "FAIL", codes: [], first: { verdict: "FAIL", codes: [] }, repaired: false, afterRepair: null, error: String(/** @type {Error} */ (error).message || error).slice(0, 200) };
  }
}

module.exports = { runFlow };
