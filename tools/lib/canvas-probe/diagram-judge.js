// @ts-check
"use strict";
// Judges one model answer to a diagram request the way the app does it: the real extractor of the bridge, the real
// `applyBlocks` of the island (append rules included), the real Mermaid validation, and a count of the diagram's elements.
// Async because validation runs in a browser; the validator is injected, so the unit tests use a fake one.

const MAX_BLOCKS_NOTE = 1;

const HEADER_LINE = /^(?:flowchart|graph|sequenceDiagram|classDiagram(?:-v2)?|stateDiagram(?:-v2)?|erDiagram|gantt)\b/;
const GANTT_SKIP = /^(?:title|dateFormat|axisFormat|tickInterval|excludes|includes|todayMarker|section|weekday|weekend|accTitle|accDescr)\b/i;

/** Content lines without header, comments, directives and blank lines. @param {string} source */
const contentLines = (source) => source.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith("%%") && l !== "---" && !HEADER_LINE.test(l));

/**
 * What a "size" means per type, measured on the text (rough on purpose: it flags answers that are far too small):
 * flowchart = distinct node ids; sequence = messages; class = distinct classes; state = transitions; er = distinct
 * entities; gantt = tasks.
 * @param {string} type @param {string} source
 */
function countElements(type, source) {
  const lines = contentLines(source);
  if (type === "sequence") return lines.filter((l) => /(?:-->>|->>|--x|-x|-->|->|--\)|-\))/.test(l) && l.includes(":")).length;
  if (type === "stateDiagram") return lines.filter((l) => l.includes("-->")).length;
  if (type === "gantt") return lines.filter((l) => l.includes(":") && !GANTT_SKIP.test(l)).length;
  if (type === "er") {
    const names = new Set();
    for (const l of lines) {
      const rel = /^([A-Za-z_][\w-]*)\s+[|}o][|o]--[|o][|{]\s+([A-Za-z_][\w-]*)/.exec(l);
      if (rel) { names.add(rel[1]); names.add(rel[2]); }
      const block = /^([A-Za-z_][\w-]*)\s*\{/.exec(l);
      if (block) names.add(block[1]);
    }
    return names.size;
  }
  if (type === "classDiagram") {
    const names = new Set();
    for (const l of lines) {
      const decl = /^class\s+([A-Za-z_][\w-]*)/.exec(l);
      if (decl) names.add(decl[1]);
      const rel = /^([A-Za-z_][\w-]*)\s+(?:"[^"]*"\s+)?(?:<\|--|--\|>|\*--|--\*|o--|--o|-->|<--|--|\.\.>|<\.\.|\.\.\|>|<\|\.\.|\.\.)\s+(?:"[^"]*"\s+)?([A-Za-z_][\w-]*)/.exec(l);
      if (rel) { names.add(rel[1]); names.add(rel[2]); }
    }
    return names.size;
  }
  // flowchart
  const ids = new Set();
  for (const l of lines) {
    if (/^(?:subgraph|end|style|classDef|class|linkStyle|click|direction)\b/.test(l)) continue;
    for (const m of l.matchAll(/(?:^|-->|---|==>|-\.->|&|;)\s*(?:\|[^|]*\|\s*)?([A-Za-z_][\w]*)\s*(?=\[|\(|\{|>|-->|---|==>|-\.|&|;|$)/g)) ids.add(m[1]);
  }
  return ids.size;
}

/** @param {string[]} codes @param {Record<string, unknown>} [details] */
const result = (codes, details = {}) => ({ verdict: codes.some((c) => !c.startsWith("note:")) ? "FAIL" : "PASS", codes, details });

/**
 * @param {{ bridge: any, applyDiagramBlocks: Function, detectType: Function, validate: (source: string) => Promise<any> }} env
 * @param {import("./scenarios-diagram").DiagramScenario} scenario @param {string} answer
 */
async function judgeDiagram(env, scenario, answer) {
  const { expect } = scenario;
  const blocks = env.bridge.dropSupersededBlocks(env.bridge.extractDiagramBlocks(answer), "replace");
  if (expect.noBlock) return result(blocks.length ? ["UNEXPECTED_BLOCK"] : []);
  if (!blocks.length) return result(expect.allowNoBlock ? ["note:DECLINED_WITHOUT_BLOCK"] : ["NO_BLOCK"]);
  const codes = [];
  if (blocks.length > MAX_BLOCKS_NOTE) codes.push("note:MULTIPLE_BLOCKS");
  if (/```/.test(answer.replace(/<diagram[\s\S]*?<\/diagram>/gi, (b) => b.replace(/```/g, "")))) codes.push("note:FENCE_OUTSIDE_BLOCK");
  if (blocks.some((/** @type {{ body: string }} */ b) => /```/.test(b.body))) codes.push("note:FENCE_INSIDE_BLOCK");

  const applied = env.applyDiagramBlocks(scenario.source, blocks);
  const source = applied.source;
  const detected = env.detectType(source);
  const details = { chars: source.length, notes: applied.notes, source };
  if (expect.unsupported) {
    return result(detected.kind === "supported" ? ["note:FELL_BACK_TO_SUPPORTED_TYPE"] : ["UNSUPPORTED_TYPE"], details);
  }
  if (detected.kind !== "supported") return result(["WRONG_TYPE"], { ...details, header: detected.header || "" });
  if (expect.type && detected.type !== expect.type) codes.push("WRONG_TYPE");

  const checked = await env.validate(source);
  if (!checked.ok) return result([...codes, "PARSE_ERROR"], { ...details, line: checked.line, message: checked.message });

  const elements = countElements(detected.type, source);
  if (expect.min && elements < expect.min) codes.push("TOO_FEW_NODES");
  // Names are compared ignoring case: a model may write the entity as PEDIDO, Pedido or pedido, and all of them keep it.
  const lower = source.toLowerCase();
  const has = (/** @type {string} */ token) => lower.includes(token.toLowerCase());
  if ((expect.keeps || []).some((/** @type {string} */ token) => !has(token))) codes.push("LOST_CONTENT");
  if ((expect.adds || []).some((/** @type {string} */ token) => !has(token))) codes.push("MISSING_ADDITION");
  if (applied.notes.length) codes.push("note:APPEND_ADJUSTED");
  return result(codes, { ...details, elements, type: detected.type });
}

module.exports = { judgeDiagram, countElements };