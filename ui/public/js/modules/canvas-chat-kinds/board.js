// @ts-check
// Board kind of the canvas chat: <board> Mermaid drawings for the Excalidraw board (EP-19.09).
import { extractTagged, INLINE_ONLY } from "./shared.js";

const RULES = `Você está no canvas de Quadros (diagramas) do harness. Para criar ou alterar o desenho, responda com um bloco neste formato exato:
<board mode="append">
flowchart TD
  A[Início] --> B[Fim]
</board>
O conteúdo é um diagrama Mermaid dos tipos flowchart/graph, sequenceDiagram ou classDiagram, sem cercas de código.
mode="replace" limpa o quadro e coloca o diagrama; mode="append" acrescenta abaixo do que já existe. Use mode="replace" somente quando o usuário pedir para refazer ou limpar o quadro; para acrescentar algo, use sempre mode="append". Textos curtos, no máximo 25 nós.
Fora do bloco, explique em 1-2 frases o que foi feito. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const REMINDER = `Lembrete do canvas de Quadros: para criar ou alterar o desenho, responda com um bloco <board mode="append|replace"> com Mermaid (flowchart, sequenceDiagram ou classDiagram), sem cercas de código; para só conversar, responda sem o bloco. ${INLINE_ONLY}`;

/**
 * Extracts the <board> blocks (Mermaid drawings) of an answer: at most 3, each capped; `mode` is "replace" or "append".
 * @param {string} fullText
 * @returns {Array<{ mode: "append" | "replace", body: string }>}
 */
export function extractBoardBlocks(fullText) {
  return extractTagged(fullText, "board", (attributes, body) =>
    body.trim() ? { mode: /mode\s*=\s*"replace"/i.test(attributes) ? "replace" : "append", body } : null);
}

/** @type {import("./shared.js").ChatKind} */
export const boardKind = {
  tag: "board",
  replacing: "replace",
  texts: { rules: RULES, reminder: REMINDER, current: "Quadro atual", changed: "O quadro mudou", selected: "nó selecionado" },
  extract: extractBoardBlocks,
  toast: (count) => (count === 1 ? "Quadro atualizado pelo chat" : `Quadro atualizado pelo chat (${count} blocos)`),
};