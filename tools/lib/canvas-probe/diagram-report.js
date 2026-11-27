// @ts-check
"use strict";
// Markdown report of the diagram probe (EP-21.06): pass rate on the first try and after one repair, per model, type and
// size, latency, tokens, failure codes, and the verdict against the threshold fixed BEFORE the run (modelos.md).
// Rows come from run.js; this module only aggregates, so it is unit-tested with canned rows.

/** Threshold of docs/harness-evolution/02-epics/EP-21-diagramas-estruturados/modelos.md, set before anything was measured. */
const THRESHOLD = Object.freeze({ smallMedium: 0.9, large: 0.7 });
const SIZES = ["small", "medium", "large"];

/** @typedef {{ model: string, scenario: string, family: string, size: string | null, run: number, verdict: string, codes: string[], first: { verdict: string, codes: string[] }, repaired: boolean, afterRepair: { verdict: string, codes: string[] } | null, ms?: number, usage?: { output: number, reasoning: number, input: number } | null, error?: string }} Row */

const pct = (/** @type {number} */ n, /** @type {number} */ total) => (total ? `${Math.round((100 * n) / total)}% (${n}/${total})` : "-");
const rate = (/** @type {number} */ n, /** @type {number} */ total) => (total ? n / total : 0);
const avg = (/** @type {number[]} */ xs) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);
const unique = (/** @type {string[]} */ xs) => [...new Set(xs)];

/** @param {number[]} xs @param {number} p */
function percentile(xs, p) {
  if (!xs.length) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** Hard failures only: codes that start with `note:` are observations. @param {string[]} codes */
const hard = (codes) => codes.filter((c) => !c.startsWith("note:"));

/** Calls that got an answer. A call error (usage limit, outage) says nothing about the model, so it never counts as a miss. @param {Row[]} rows */
const answeredOf = (rows) => rows.filter((r) => !r.error);

/** Rates are over answered calls only; `errors` is reported on its own. @param {Row[]} rows */
function summary(rows) {
  const answered = answeredOf(rows);
  const firstPass = answered.filter((r) => r.first.verdict === "PASS").length;
  const finalPass = answered.filter((r) => r.verdict === "PASS").length;
  const invalid = answered.filter((r) => r.first.codes.includes("PARSE_ERROR"));
  const fixed = invalid.filter((r) => r.afterRepair && r.afterRepair.verdict === "PASS").length;
  const ms = answered.map((r) => r.ms || 0).filter(Boolean);
  const out = answered.map((r) => (r.usage ? r.usage.output : 0)).filter(Boolean);
  const reasoning = answered.map((r) => (r.usage ? r.usage.reasoning : 0)).filter(Boolean);
  return { total: answered.length, firstPass, finalPass, invalid: invalid.length, fixed, errors: rows.length - answered.length, p50: percentile(ms, 50), p90: percentile(ms, 90), output: out.length ? avg(out) : null, reasoning: out.length ? avg(reasoning) : null };
}

/**
 * Verdict of one model against the threshold, on the generated scenarios (the ones that have a size). `missing` counts
 * the sized scenarios that never got an answer: with any of them the model is not judged.
 * @param {Row[]} rows
 */
function verdictOf(rows) {
  const sized = rows.filter((r) => r.size);
  const answered = answeredOf(sized);
  const missing = unique(sized.map((r) => r.scenario)).filter((id) => !answered.some((r) => r.scenario === id)).length;
  const sm = answered.filter((r) => r.size !== "large");
  const lg = answered.filter((r) => r.size === "large");
  const smRate = rate(sm.filter((r) => r.verdict === "PASS").length, sm.length);
  const lgRate = rate(lg.filter((r) => r.verdict === "PASS").length, lg.length);
  return { smRate, lgRate, missing, passes: missing === 0 && sm.length > 0 && lg.length > 0 && smRate >= THRESHOLD.smallMedium && lgRate >= THRESHOLD.large };
}

/** "passed/answered CODES", plus how many calls failed; "sem resposta" when none was answered. @param {Row[]} hits */
function scenarioCell(hits) {
  const answered = answeredOf(hits);
  const errors = hits.length - answered.length;
  if (!answered.length) return `sem resposta (${errors} erros)`;
  const codes = unique(answered.flatMap((r) => hard(r.codes)));
  return `${answered.filter((r) => r.verdict === "PASS").length}/${answered.length}${codes.length ? ` ${codes.join(",")}` : ""}${errors ? ` (+${errors} erros)` : ""}`;
}

/** @param {Row[]} rows @param {{ date?: string, repeat?: number, note?: string }} [meta] */
function toDiagramReport(rows, meta = {}) {
  // Mermaid (dg-) and flow (fl-, EP-21.10) scenarios share the report: both have sizes, one repair and the same threshold.
  const structured = (/** @type {Row} */ r) => /^(?:dg|fl)-/.test(r.scenario);
  const diagram = rows.filter(structured);
  const legacy = rows.filter((r) => !structured(r));
  const models = unique(rows.map((r) => r.model));
  const by = (/** @type {Row[]} */ list, /** @type {string} */ model) => list.filter((r) => r.model === model);
  const lines = [`# Sonda de diagramas e do chat do canvas (EP-21.06)${meta.date ? `, ${meta.date}` : ""}`, ""];
  if (meta.note) lines.push(meta.note, "");
  // Models may have been run a different number of times (the slow ones fewer): say so per model when they differ.
  const repeats = models.map((m) => Math.max(1, ...by(rows, m).map((r) => r.run || 1)));
  const repeatText = meta.repeat ? String(meta.repeat) : new Set(repeats).size === 1 ? String(repeats[0]) : models.map((m, i) => `${m.split("/").pop()} ${repeats[i]}`).join(", ");
  lines.push(`Modelos: ${models.join(", ")}. Repetições por cenário: ${repeatText}. Limiar fixado antes da execução: ${THRESHOLD.smallMedium * 100}% após um reparo nos cenários pequenos e médios, ${THRESHOLD.large * 100}% nos grandes.`, "");

  if (diagram.length) {
    lines.push("## Resumo por modelo (diagramas)", "", "| Modelo | Execuções | 1ª tentativa | Após 1 reparo | Reparos que funcionaram | Mediana | p90 | Tokens de saída (média) | Raciocínio (média) | Erros de chamada |", "|---|---|---|---|---|---|---|---|---|---|");
    for (const model of models) {
      const s = summary(by(diagram, model));
      if (!s.total && !s.errors) continue;
      lines.push(`| ${model} | ${s.total} | ${pct(s.firstPass, s.total)} | ${pct(s.finalPass, s.total)} | ${pct(s.fixed, s.invalid)} | ${(s.p50 / 1000).toFixed(1)} s | ${(s.p90 / 1000).toFixed(1)} s | ${s.output ?? "-"} | ${s.reasoning ?? "-"} | ${s.errors} |`);
    }
    lines.push("", "## Veredito pelo limiar (cenários com tamanho)", "", "| Modelo | Pequeno e médio, após reparo | Grande, após reparo | Passa |", "|---|---|---|---|");
    for (const model of models) {
      const v = verdictOf(by(diagram, model));
      lines.push(`| ${model} | ${Math.round(v.smRate * 100)}% | ${Math.round(v.lgRate * 100)}% | ${v.missing ? `incompleto (${v.missing} cenários sem resposta)` : v.passes ? "sim" : "não"} |`);
    }
    const families = unique(diagram.map((r) => r.family));
    const cell = (/** @type {Row[]} */ all) => {
      const list = answeredOf(all);
      return list.length ? `${Math.round((100 * list.filter((r) => r.first.verdict === "PASS").length) / list.length)}% / ${Math.round((100 * list.filter((r) => r.verdict === "PASS").length) / list.length)}%` : "-";
    };
    lines.push("", "## Por tipo (1ª tentativa / após reparo)", "", `| Tipo | ${models.join(" | ")} |`, `|---|${models.map(() => "---").join("|")}|`);
    for (const family of families) lines.push(`| ${family} | ${models.map((m) => cell(by(diagram, m).filter((r) => r.family === family))).join(" | ")} |`);
    lines.push("", "## Por tamanho (1ª tentativa / após reparo)", "", `| Tamanho | ${models.join(" | ")} |`, `|---|${models.map(() => "---").join("|")}|`);
    for (const size of SIZES) lines.push(`| ${size} | ${models.map((m) => cell(by(diagram, m).filter((r) => r.size === size))).join(" | ")} |`);
    lines.push("", "## Por cenário (aprovadas / execuções, código de falha)", "", `| Cenário | ${models.join(" | ")} |`, `|---|${models.map(() => "---").join("|")}|`);
    for (const scenario of unique(diagram.map((r) => r.scenario))) {
      lines.push(`| ${scenario} | ${models.map((m) => {
        const hits = by(diagram, m).filter((r) => r.scenario === scenario);
        if (!hits.length) return "-";
        return scenarioCell(hits);
      }).join(" | ")} |`);
    }
    lines.push("", "## Códigos de falha na primeira tentativa", "");
    for (const model of models) {
      const counts = /** @type {Record<string, number>} */ ({});
      for (const r of answeredOf(by(diagram, model))) for (const code of hard(r.first.codes)) counts[code] = (counts[code] || 0) + 1;
      lines.push(`- ${model}: ${Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ") || "nenhum"}`);
    }
  }
  if (legacy.length) {
    lines.push("", "## Cenários antigos do chat do canvas (P-109: mapa mental e quadro)", "", `| Cenário | ${models.join(" | ")} |`, `|---|${models.map(() => "---").join("|")}|`);
    for (const scenario of unique(legacy.map((r) => r.scenario))) {
      lines.push(`| ${scenario} | ${models.map((m) => {
        const hits = by(legacy, m).filter((r) => r.scenario === scenario);
        if (!hits.length) return "-";
        return scenarioCell(hits);
      }).join(" | ")} |`);
    }
    lines.push("", "Taxa de aprovação:");
    for (const model of models) {
      const list = answeredOf(by(legacy, model));
      const errors = by(legacy, model).length - list.length;
      if (list.length || errors) lines.push(`- ${model}: ${pct(list.filter((r) => r.verdict === "PASS").length, list.length)}${errors ? `, ${errors} erros de chamada` : ""}`);
    }
  }
  return lines.join("\n");
}

module.exports = { toDiagramReport, summary, verdictOf, percentile, THRESHOLD };