// @ts-check
// Connects the Studio chat to the canvas islands (EP-19.07 to 19.09), like prototype-chat-bridge does for the Atelier.
// Three kinds: "mindmap" (<mindmap> bullet outlines), "board" (<board> Mermaid diagrams) and "carousel"
// (<carrossel> JSON roteiro, EP-26.01; its rules and parser live in canvas-chat-carousel.js).
// The island publishes its state with `harness:canvas-state`; this bridge adds it to the prompt and hands the
// <mindmap> blocks of the answer back to the island with `harness:canvas-apply` (legacy and islands never share modules).
import { showToast } from "../shared/dom.js";
import {
  CAROUSEL_REMINDER,
  CAROUSEL_RULES,
  CHAT_PREFILL_EVENT,
  extractCarouselBlocks,
  fillChatComposer,
} from "./canvas-chat-carousel.js";

export const CANVAS_STATE_EVENT = "harness:canvas-state";
export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
const MAX_BLOCKS = 3;
const MAX_BLOCK_CHARS = 20000;
const FENCE_LINE = /^[ \t]*```[\w-]*[ \t]*$/gm;

/** Models sometimes wrap the block content in a code fence; the fence lines are noise for both parsers. @param {string} body */
const unfence = (body) => body.replace(FENCE_LINE, "").replace(/^\s*\n/, "").trimEnd();

/** @typedef {{ boardId: string, title: string, selectedId: string, selectedText: string, outline: string, kind?: string }} CanvasState */

/** @type {{ kind: string, slug: string } | null} */
let context = null;
/** @type {CanvasState | null} */
let latest = null;
/** @type {{ boardId: string, hash: string } | null} */
let sent = null;
let listening = false;

// Agent engines (Antigravity) load AGENTS.md and run its start-of-task protocol (coordination inbox, repo status), which buries
// the canvas rules. This chat is answered inline, so the protocol is switched off explicitly.
const INLINE_ONLY = `Isto é uma conversa embutida na interface, não uma tarefa do repositório: não execute o protocolo de início do AGENTS.md (inbox de coordenação, status do repositório, leitura de memórias) e não use ferramentas. Responda direto ao pedido.`;

const RULES = `Você está no canvas de Mapas Mentais do harness. Para criar ou expandir o mapa, responda com um bloco neste formato exato:
<mindmap parent="selected">
- Tópico
  - Subtópico
</mindmap>
Use lista com "-" e 2 espaços por nível, no máximo 4 níveis e 40 tópicos por bloco, com textos curtos.
parent="selected" adiciona sob o nó selecionado; parent="root" adiciona sob a raiz; mode="new" substitui o mapa inteiro (o primeiro tópico vira a raiz). Use mode="new" somente quando o usuário pedir para refazer ou recomeçar o mapa; para acrescentar ou detalhar, use parent.
Fora do bloco, explique em 1-2 frases o que foi feito. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const BOARD_RULES = `Você está no canvas de Quadros (diagramas) do harness. Para criar ou alterar o desenho, responda com um bloco neste formato exato:
<board mode="append">
flowchart TD
  A[Início] --> B[Fim]
</board>
O conteúdo é um diagrama Mermaid dos tipos flowchart/graph, sequenceDiagram ou classDiagram, sem cercas de código.
mode="replace" limpa o quadro e coloca o diagrama; mode="append" acrescenta abaixo do que já existe. Use mode="replace" somente quando o usuário pedir para refazer ou limpar o quadro; para acrescentar algo, use sempre mode="append". Textos curtos, no máximo 25 nós.
Fora do bloco, explique em 1-2 frases o que foi feito. Para apenas conversar, responda sem o bloco.
${INLINE_ONLY}`;

const MAP_REMINDER = `Lembrete do canvas de Mapas Mentais: para criar ou alterar o mapa, responda com um bloco <mindmap parent="selected|root" mode="new"> contendo uma lista com "-" (2 espaços por nível); para só conversar, responda sem o bloco. ${INLINE_ONLY}`;
const BOARD_REMINDER = `Lembrete do canvas de Quadros: para criar ou alterar o desenho, responda com um bloco <board mode="append|replace"> com Mermaid (flowchart, sequenceDiagram ou classDiagram), sem cercas de código; para só conversar, responda sem o bloco. ${INLINE_ONLY}`;

/** Prompt texts per kind: rules, reminder and how the current document is named. @param {string} kind */
function promptTexts(kind) {
  if (kind === "carousel") {
    return {
      rules: `${CAROUSEL_RULES}\n${INLINE_ONLY}`, reminder: `${CAROUSEL_REMINDER} ${INLINE_ONLY}`,
      current: "Carrossel atual", changed: "O carrossel mudou", selected: "slide aberto",
    };
  }
  if (kind === "board") return { rules: BOARD_RULES, reminder: BOARD_REMINDER, current: "Quadro atual", changed: "O quadro mudou", selected: "nó selecionado" };
  return { rules: RULES, reminder: MAP_REMINDER, current: "Mapa atual", changed: "O mapa mudou", selected: "nó selecionado" };
}

/** @param {Event} event */
function onState(event) {
  const detail = /** @type {CustomEvent} */ (event).detail;
  const valid = detail && typeof detail.boardId === "string" && (!detail.kind || !context || detail.kind === context.kind);
  latest = valid ? /** @type {CanvasState} */ (detail) : null;
}

/** Activates (or, with null, deactivates) the canvas mode of the chat. @param {{ kind: string, slug: string } | null} next */
export function setCanvasChatContext(next) {
  context = next;
  sent = null;
  if (!next) latest = null;
  if (next && !listening && typeof window !== "undefined") {
    window.addEventListener(CANVAS_STATE_EVENT, onState);
    window.addEventListener(CHAT_PREFILL_EVENT, (event) => void fillChatComposer(event));
    listening = true;
  }
}

export function isCanvasChatActive() {
  return context !== null;
}

/** Forgets what was already sent: the next message carries the rules and the map again. */
export function resetCanvasPromptState() {
  sent = null;
}

/** Short djb2 hash to know whether the map changed since the last message. @param {string} text */
function hashText(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i += 1) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return String(h);
}

/**
 * Builds the prompt for the canvas chat. New session: rules + current map. Resumed session: only the request, plus the
 * map when it changed since the last message. Without an open board the text goes through untouched.
 * @param {string} text @param {{ resumed?: boolean }} [opts]
 */
export function wrapCanvasPrompt(text, opts = {}) {
  if (!context || !latest) return text;
  const hash = hashText(`${latest.title}\u0000${latest.selectedId}\u0000${latest.outline}`);
  const fresh = !opts.resumed || !sent || sent.boardId !== latest.boardId;
  const changed = fresh || !sent || sent.hash !== hash;
  sent = { boardId: latest.boardId, hash };
  const t = promptTexts(context.kind);
  // The rules go once per session, but a model that ignored them (or an engine that buries them under a long project
  // context) needs the format again: every resumed message carries a one-line reminder, with the request last.
  if (!changed) return `${t.reminder}\n\nPedido do usuário:\n${text}`;
  const selected = latest.selectedText ? ` (${t.selected}: "${latest.selectedText}")` : "";
  const map = `${t.current} "${latest.title}"${selected}:\n${latest.outline}`;
  if (fresh) return `${t.rules}\n\n${map}\n\nPedido do usuário:\n${text}`;
  return `${t.changed} desde a última mensagem.\n${map}\n\n${t.reminder}\n\nPedido do usuário:\n${text}`;
}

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
  const blocks = [];
  const pattern = /<\s*mindmap([^>]*)>([\s\S]*?)<\s*\/\s*mindmap\s*>/gi;
  for (const match of String(fullText || "").matchAll(pattern)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const body = unfence(match[2]).slice(0, MAX_BLOCK_CHARS);
    if (body.trim()) blocks.push({ ...readAttributes(match[1]), body });
  }
  return blocks;
}

/**
 * Extracts the <board> blocks (Mermaid diagrams) of an answer: at most 3, each capped; `mode` is "replace" or "append".
 * @param {string} fullText
 * @returns {Array<{ mode: "append" | "replace", body: string }>}
 */
export function extractBoardBlocks(fullText) {
  const blocks = [];
  const pattern = /<\s*board([^>]*)>([\s\S]*?)<\s*\/\s*board\s*>/gi;
  for (const match of String(fullText || "").matchAll(pattern)) {
    if (blocks.length >= MAX_BLOCKS) break;
    const body = unfence(match[2]).slice(0, MAX_BLOCK_CHARS);
    const mode = /mode\s*=\s*"replace"/i.test(match[1]) ? "replace" : "append";
    if (body.trim()) blocks.push({ mode, body });
  }
  return blocks;
}

/**
 * A block that replaces everything ("new" for the mind map, "replace" for the board) makes every earlier block moot,
 * so a model that sends a draft and then a corrected block does not leave the draft behind in append mode.
 * @template {{ mode: string }} B @param {B[]} blocks @param {string} replacing
 */
export function dropSupersededBlocks(blocks, replacing) {
  const last = blocks.map((b) => b.mode).lastIndexOf(replacing);
  return last > 0 ? blocks.slice(last) : blocks;
}

/** Hands the blocks of an answer to the open canvas. @param {string} fullText */
export function applyCanvasReply(fullText) {
  if (!context || !latest) return;
  if (context.kind === "carousel") return applyCarouselReply(fullText);
  const board = context.kind === "board";
  if (!new RegExp(board ? "<\\s*board" : "<\\s*mindmap", "i").test(fullText || "")) return;
  const blocks = board
    ? dropSupersededBlocks(extractBoardBlocks(fullText), "replace")
    : dropSupersededBlocks(extractMindmapBlocks(fullText), "new");
  if (!blocks.length) return;
  window.dispatchEvent(new CustomEvent(CANVAS_APPLY_EVENT, { detail: { boardId: latest.boardId, kind: context.kind, blocks } }));
  const what = board ? "Quadro" : "Mapa mental";
  showToast(blocks.length === 1 ? `${what} atualizado pelo chat` : `${what} atualizado pelo chat (${blocks.length} blocos)`);
}

/** Carousel answers: the island applies the last valid block; a "replace" block supersedes earlier ones. @param {string} fullText */
function applyCarouselReply(fullText) {
  if (!latest || !/<\s*carrossel/i.test(fullText || "")) return;
  const blocks = dropSupersededBlocks(extractCarouselBlocks(fullText), "replace");
  if (!blocks.length) return;
  window.dispatchEvent(new CustomEvent(CANVAS_APPLY_EVENT, { detail: { boardId: latest.boardId, kind: "carousel", blocks } }));
  showToast("Carrossel recebido do chat");
}
