// @ts-check
// Mermaid diagram kind of the canvas chat (EP-21.05): <diagram mode="replace|append"> blocks for the Diagramas tab.
// The island validates the Mermaid text, decides whether "append" is allowed for the open type, and shows the person a
// before/after review; this module only teaches the model the format and pulls the blocks out of the answer.
import { extractTagged, INLINE_ONLY } from "./shared.js";

const RULES = `Você está no editor de Diagramas Mermaid do harness. Para criar ou alterar o diagrama aberto, responda com um bloco neste formato exato:
<diagram mode="replace">
erDiagram
  CLIENTE ||--o{ PEDIDO : faz
</diagram>
O conteúdo é Mermaid de um destes tipos: flowchart, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram ou gantt. Sem cercas de código, sem HTML e sem click nem callbacks.
Rótulos com acento, espaço ou caractere especial vão entre aspas, como em PEDIDO ||--|{ ITEM : "contém".
mode="replace" devolve o diagrama COMPLETO já ajustado: use para criar, refazer e também para alterar algo que já existe. mode="append" só acrescenta linhas ao final do diagrama aberto e vale para flowchart, sequenceDiagram, classDiagram e erDiagram: envie apenas as linhas novas, sem repetir o cabeçalho. Nos outros tipos o append é tratado como replace.
Fora do bloco, explique em 1-2 frases, em português, o que mudou e por quê: a pessoa vai revisar o antes e o depois antes de aceitar. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const REMINDER = `Lembrete do editor de Diagramas: para criar ou alterar o diagrama, responda com um bloco <diagram mode="replace|append"> com Mermaid (flowchart, sequenceDiagram, classDiagram, stateDiagram-v2, erDiagram ou gantt), sem cercas de código; replace traz o diagrama completo, append só as linhas novas; rótulos com acento ou caracteres especiais entre aspas; para só conversar, responda sem o bloco. ${INLINE_ONLY}`;

const EXPLANATION_MAX = 600;

/**
 * Extracts the <diagram> blocks of an answer: at most 3, each capped. `mode` is "append" only when the block says so;
 * a block without a mode is a complete diagram, so it replaces.
 * @param {string} fullText
 * @returns {Array<{ mode: "replace" | "append", body: string }>}
 */
export function extractDiagramBlocks(fullText) {
  return extractTagged(fullText, "diagram", (attributes, body) =>
    body.trim() ? { mode: /mode\s*=\s*"append"/i.test(attributes) ? "append" : "replace", body } : null);
}

/**
 * What the model said around the blocks: the explanation the person reads next to the before/after.
 * @param {string} fullText
 */
export function explainDiagramReply(fullText) {
  const text = String(fullText || "")
    .replace(/<\s*diagram[^>]*>[\s\S]*?<\s*\/\s*diagram\s*>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > EXPLANATION_MAX ? `${text.slice(0, EXPLANATION_MAX - 1).trimEnd()}…` : text;
}

/** @type {import("./shared.js").ChatKind} */
export const diagramKind = {
  tag: "diagram",
  replacing: "replace",
  texts: { rules: RULES, reminder: REMINDER, current: "Diagrama atual", changed: "O diagrama mudou", selected: "trecho selecionado" },
  extract: extractDiagramBlocks,
  toast: () => "Alteração do diagrama recebida do chat: revise o antes e o depois",
  detail: (fullText) => ({ explanation: explainDiagramReply(fullText) }),
};