// @ts-check
// Flow kind of the canvas chat (EP-21.10): <flow mode="replace|merge"> JSON blocks for the Flow editor of the
// Diagramas tab. Only the semantic graph travels (ids, types, labels, edges): the layout comes from ELK. The island
// parses, validates and shows the person the changes before applying; this module teaches the format and extracts it.
import { explainDiagramReply } from "./diagram.js";
import { extractTagged, INLINE_ONLY } from "./shared.js";

const FORMAT = `<flow mode="merge">
{"nodes":[{"id":"revisar","type":"agent","label":"Revisar pedido"}],"edges":[["analisar","revisar"],["revisar","decidir"]],"remove":[["analisar","decidir"]]}
</flow>`;

const RULES = `Você está no editor de Fluxos do harness. Para criar ou alterar o fluxo aberto, responda com um bloco neste formato exato:
${FORMAT}
O conteúdo é só JSON, sem cercas de código e sem posições. Tipos de nó: start (início, sem entrada), end (fim, sem saída), step (passo), decision (decisão, com duas saídas), agent (agente), tool (ferramenta), note (nota, sem ligações). Cada nó tem id (letras, números, _ ou -), type e label curto.
Ligações são pares ["de","para"]. Saindo de uma decisão, o terceiro item diz o caminho: ["decidir","fim","sim"] ou ["decidir","revisar","não"].
mode="merge" altera o fluxo aberto: nós com id novo entram, nós com id existente mudam rótulo ou tipo, e NADA é apagado a menos que esteja em "remove" (um id para apagar um nó e as ligações dele, ou um par ["de","para"] para apagar só uma ligação). Para inserir um passo no meio, apague a ligação antiga em "remove" e crie as duas novas. mode="replace" troca o fluxo inteiro: use só para criar do zero ou refazer.
Em um fluxo executável não pode haver ciclo.
Fora do bloco, explique em 1-2 frases, em português, o que mudou: a pessoa vai revisar antes de aceitar. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const REMINDER = `Lembrete do editor de Fluxos: para criar ou alterar o fluxo, responda com um bloco <flow mode="merge|replace"> contendo só o JSON {"nodes":[{"id","type","label"}],"edges":[["de","para","sim|não?"]],"remove":[]}, sem posições e sem cercas de código; merge não apaga nada fora de "remove"; para só conversar, responda sem o bloco. ${INLINE_ONLY}`;

/**
 * Extracts the <flow> blocks of an answer (at most 3, each capped). `mode` is "replace" only when the block says so:
 * a block without a mode merges, which never deletes anything on its own.
 * @param {string} fullText
 * @returns {Array<{ mode: "merge" | "replace", body: string }>}
 */
export function extractFlowBlocks(fullText) {
  return extractTagged(fullText, "flow", (attributes, body) =>
    body.trim() ? { mode: /mode\s*=\s*"replace"/i.test(attributes) ? "replace" : "merge", body } : null);
}

/** The words around the blocks, which the person reads next to the changes. @param {string} fullText */
const explain = (fullText) => explainDiagramReply(String(fullText || "").replace(/<\s*flow[^>]*>[\s\S]*?<\s*\/\s*flow\s*>/gi, " "));

/** @type {import("./shared.js").ChatKind} */
export const flowKind = {
  tag: "flow",
  replacing: "replace",
  texts: { rules: RULES, reminder: REMINDER, current: "Fluxo atual", changed: "O fluxo mudou", selected: "nó selecionado" },
  extract: extractFlowBlocks,
  toast: () => "Alteração do fluxo recebida do chat: revise antes de aceitar",
  detail: (fullText) => ({ explanation: explain(fullText) }),
};
