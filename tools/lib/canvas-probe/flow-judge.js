// @ts-check
"use strict";
// Judges one model answer to a flow request the way the app does it: the real extractor of the bridge, then the real
// review plan of the island (merge and replace rules, ports of a decision, `validate.ts`, forbidden cycles). An answer the
// plan refuses is PARSE_ERROR, the code the report counts as "repairable" (the island sends it back once, as in 21.05).

/** @param {string[]} codes @param {Record<string, unknown>} [details] */
const result = (codes, details = {}) => ({ verdict: codes.some((c) => !c.startsWith("note:")) ? "FAIL" : "PASS", codes, details });

/**
 * @param {{ bridge: any, docOf: Function, planFlowReview: Function }} env
 * @param {import("./scenarios-flow").FlowScenario} scenario @param {string} answer
 */
async function judgeFlow(env, scenario, answer) {
  const { expect } = scenario;
  const blocks = env.bridge.dropSupersededBlocks(env.bridge.extractFlowBlocks(answer), "replace");
  if (expect.noBlock) return result(blocks.length ? ["UNEXPECTED_BLOCK"] : []);
  if (!blocks.length) return result(["NO_BLOCK"]);
  const codes = [];
  if (/```/.test(answer.replace(/<flow[\s\S]*?<\/flow>/gi, ""))) codes.push("note:FENCE_OUTSIDE_BLOCK");
  if (blocks.some((/** @type {{ body: string }} */ b) => /```/.test(b.body))) codes.push("note:FENCE_INSIDE_BLOCK");

  const open = env.docOf(scenario.open);
  const plan = env.planFlowReview(open, blocks, "");
  if (plan.status === "invalid") return result([...codes, "PARSE_ERROR"], { errors: plan.errors, blocks, message: plan.errors[0] });
  const nodes = plan.after.graph.nodes;
  const decisions = nodes.filter((/** @type {{ type: string }} */ n) => n.type === "decision").length;
  const details = { nodes: nodes.length, edges: plan.after.graph.edges.length, decisions, notes: plan.notes, source: JSON.stringify(plan.after.graph) };
  if (expect.min && nodes.length < expect.min) codes.push("TOO_FEW_NODES");
  if (expect.decisions && decisions < expect.decisions) codes.push("TOO_FEW_DECISIONS");
  if (expect.replace && !blocks.some((/** @type {{ mode: string }} */ b) => b.mode === "replace")) codes.push("note:MERGED_INTO_EMPTY");
  const text = nodes.map((/** @type {{ id: string, label: string }} */ n) => `${n.id} ${n.label}`).join("\n").toLowerCase();
  const has = (/** @type {string} */ token) => text.includes(token.toLowerCase());
  if ((expect.keeps || []).some((/** @type {string} */ token) => !has(token))) codes.push("LOST_CONTENT");
  if ((expect.adds || []).some((/** @type {string} */ token) => !has(token))) codes.push("MISSING_ADDITION");
  // A merge may only delete the edge it replaces: losing a node is losing what the person had.
  if (expect.merge && nodes.length < open.graph.nodes.length) codes.push("LOST_CONTENT");
  if (plan.notes.length) codes.push("note:ADJUSTED");
  return result(codes, details);
}

module.exports = { judgeFlow };
