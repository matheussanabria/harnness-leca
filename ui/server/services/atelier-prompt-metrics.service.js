// @ts-check
// EP-15.08: size of each block the Atelier sends to the model, so context optimizations are chosen and checked by numbers.
// Only sizes leave this module, never content.

/** Headings written by buildProtoContext/buildDsGuide; text before the first one counts as "outros". */
const MARKERS = [
  ["guia", /^## Design System \(OBRIGATORIO\)/],
  ["mapa", /^## (?:Prototype map|Estado ATUAL)/],
  ["css", /^### styles\/proto\.css/],
  ["telas", /^### screens\//],
  ["regras", /^## Regras para continuar/],
];

/**
 * @param {{ context?: string, instruction?: string, request?: string }} parts
 * @returns {Record<string, number>} characters per block, plus "total"
 */
function measurePrompt({ context = "", instruction = "", request = "" }) {
  const sizes = { instrucoes: instruction.length, guia: 0, mapa: 0, css: 0, telas: 0, regras: 0, outros: 0, pedido: request.length };
  let block = "outros";
  const lines = context ? context.split("\n") : [];
  lines.forEach((line, i) => {
    const marker = MARKERS.find(([, re]) => /** @type {RegExp} */ (re).test(line));
    if (marker) block = /** @type {string} */ (marker[0]);
    sizes[/** @type {keyof typeof sizes} */ (block)] += line.length + (i < lines.length - 1 ? 1 : 0);
  });
  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  return { ...sizes, total };
}

/** One log line; the token figure is an estimate (4 characters per token), not a count from the provider. */
function formatPromptMetrics(/** @type {Record<string, number>} */ sizes, /** @type {{ resumed?: boolean }} */ { resumed = false } = {}) {
  const blocks = Object.entries(sizes).map(([k, v]) => `${k}=${v}`).join(" ");
  return `contexto (caracteres) sessao=${resumed ? "retomada" : "nova"} ${blocks} tokens_estimados=${Math.round(sizes.total / 4)}`;
}

module.exports = { measurePrompt, formatPromptMetrics };
