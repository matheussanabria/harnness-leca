// @ts-check
// Connects the Studio chat to the canvas islands (EP-19.07 to 19.09), like prototype-chat-bridge does for the Atelier.
// Each kind (mindmap, board, diagram, carousel) lives in canvas-chat-kinds/ with its rules, reminder and block parser;
// this module is the generic part: it adds the island state to the prompt and hands the blocks of the answer back.
// The island publishes its state with `harness:canvas-state`; this bridge adds it to the prompt and hands the
// blocks of the answer back to the island with `harness:canvas-apply` (legacy and islands never share modules).
import { showToast } from "../shared/dom.js";
import { CHAT_PREFILL_EVENT, fillChatComposer } from "./canvas-chat-carousel.js";
import { CHAT_SEND_EVENT, sendChatFromEvent } from "./canvas-chat-send.js";
import { boardKind, extractBoardBlocks } from "./canvas-chat-kinds/board.js";
import { carouselKind } from "./canvas-chat-kinds/carousel.js";
import { diagramKind, extractDiagramBlocks } from "./canvas-chat-kinds/diagram.js";
import { extractFlowBlocks, flowKind } from "./canvas-chat-kinds/flow.js";
import { extractMindmapBlocks, mindmapKind } from "./canvas-chat-kinds/mindmap.js";
import { dropSupersededBlocks } from "./canvas-chat-kinds/shared.js";

export const CANVAS_STATE_EVENT = "harness:canvas-state";
export const CANVAS_APPLY_EVENT = "harness:canvas-apply";
export { dropSupersededBlocks, extractBoardBlocks, extractDiagramBlocks, extractFlowBlocks, extractMindmapBlocks };

/** @typedef {{ boardId: string, title: string, selectedId: string, selectedText: string, outline: string, kind?: string }} CanvasState */

const KINDS = { mindmap: mindmapKind, board: boardKind, diagram: diagramKind, flow: flowKind, carousel: carouselKind };
/** An unknown kind is answered like a mind map, as it always was. @param {string} name */
const kindOf = (name) => /** @type {Record<string, import("./canvas-chat-kinds/shared.js").ChatKind>} */ (KINDS)[name] || mindmapKind;
/** A tab that hosts more than one kind of board: the Diagramas tab also opens flows (EP-21.08). */
const GUESTS = /** @type {Record<string, string[]>} */ ({ diagram: ["flow"] });
/** The kind of the open board: the tab's own, or the guest kind its state declares. */
const activeKind = () => (latest?.kind && GUESTS[context?.kind || ""]?.includes(latest.kind) ? latest.kind : context?.kind || "");

/** @type {{ kind: string, slug: string } | null} */
let context = null;
/** @type {CanvasState | null} */
let latest = null;
/** @type {{ boardId: string, hash: string } | null} */
let sent = null;
let listening = false;

/** @param {Event} event */
function onState(event) {
  const detail = /** @type {CustomEvent} */ (event).detail;
  const hosted = (/** @type {string} */ kind) => !context || kind === context.kind || Boolean(GUESTS[context.kind]?.includes(kind));
  const valid = detail && typeof detail.boardId === "string" && (!detail.kind || hosted(detail.kind));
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
    window.addEventListener(CHAT_SEND_EVENT, (event) => latest && void sendChatFromEvent(event, latest.boardId));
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
  const t = kindOf(activeKind()).texts;
  // The rules go once per session, but a model that ignored them (or an engine that buries them under a long project
  // context) needs the format again: every resumed message carries a one-line reminder, with the request last.
  if (!changed) return `${t.reminder}\n\nPedido do usuário:\n${text}`;
  const selected = latest.selectedText ? ` (${t.selected}: "${latest.selectedText}")` : "";
  const map = `${t.current} "${latest.title}"${selected}:\n${latest.outline}`;
  if (fresh) return `${t.rules}\n\n${map}\n\nPedido do usuário:\n${text}`;
  return `${t.changed} desde a última mensagem.\n${map}\n\n${t.reminder}\n\nPedido do usuário:\n${text}`;
}

/** Hands the blocks of an answer to the open canvas. @param {string} fullText */
export function applyCanvasReply(fullText) {
  if (!context || !latest) return;
  const name = activeKind();
  const kind = kindOf(name);
  if (!new RegExp(`<\\s*${kind.tag}`, "i").test(fullText || "")) return;
  const blocks = dropSupersededBlocks(kind.extract(fullText), kind.replacing);
  if (!blocks.length) return;
  const detail = { boardId: latest.boardId, kind: name, blocks, ...kind.detail?.(fullText) };
  window.dispatchEvent(new CustomEvent(CANVAS_APPLY_EVENT, { detail }));
  showToast(kind.toast(blocks.length));
}