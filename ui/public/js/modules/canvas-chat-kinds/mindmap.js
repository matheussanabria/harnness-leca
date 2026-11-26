// @ts-check
// Mind map kind of the canvas chat: <mindmap> bullet outlines (EP-19.07).
import { extractTagged, INLINE_ONLY } from "./shared.js";

const RULES = `Você está no canvas de Mapas Mentais do harness. Para criar ou expandir o mapa, responda com um bloco neste formato exato:
<mindmap parent="selected">
- Tópico
  - Subtópico
</mindmap>
Use lista com "-" e 2 espaços por nível, no máximo 4 níveis e 40 tópicos por bloco, com textos curtos.
parent="selected" adiciona sob o nó selecionado; parent="root" adiciona sob a raiz; mode="new" substitui o mapa inteiro (o primeiro tópico vira a raiz). Use mode="new" somente quando o usuário pedir para refazer ou recomeçar o mapa; para acrescentar ou detalhar, use parent.
Fora do bloco, explique em 1-2 frases o que foi feito. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const REMINDER = `Lembrete do canvas de Mapas Mentais: para criar ou alterar o mapa, responda com um bloco <mindmap parent="selected|root" mode="new"> contendo uma lista com "-" (2 espaços por nível); para só conversar, responda sem o bloco. ${INLINE_ONLY}`;

/** @param {string} raw */
function readAttributes(raw) {
  const attr = (/** @type {string} */ name) => new RegExp(`${name}\\s*=\\s*"([^"]*)"`, "i").exec(raw)?.[1]?.trim().toLowerCase() || "";
  const mode = attr("mode") === "new" ? "new" : "append";
  const parent = attr("parent") === "root" ? "root" : "selected";
  return { mode, parent };
}

/**
 * Extracts the <mindmap> blocks of an answer (at most 3, each capped), leaving the outline parsing to the island.
 * @param {string} fullText
 * @returns {Array<{ mode: "append" | "new", parent: "selected" | "root", body: string }>}
 */
export function extractMindmapBlocks(fullText) {
  return extractTagged(fullText, "mindmap", (attributes, body) => (body.trim() ? { ...readAttributes(attributes), body } : null));
}

/** @type {import("./shared.js").ChatKind} */
export const mindmapKind = {
  tag: "mindmap",
  replacing: "new",
  texts: { rules: RULES, reminder: REMINDER, current: "Mapa atual", changed: "O mapa mudou", selected: "nó selecionado" },
  extract: extractMindmapBlocks,
  toast: (count) => (count === 1 ? "Mapa mental atualizado pelo chat" : `Mapa mental atualizado pelo chat (${count} blocos)`),
};