// @ts-check
// Keeps one chat's context from leaking into another while an answer streams. The chat state (`state.chatTurns`,
// `cs.currentChatFile`) is global, so a swap in the middle of a stream would make the stream's finish step save or
// unlock the wrong conversation. Swap entry points ask `chatSwapBlocked()`; stream finish steps ask `isChatOrigin()`.
import { state } from "../shared/state.js";
import { cs } from "./chat-store.js";
import { isChatStreamingFor } from "./chat-execution-store.js";

export const CHAT_SWAP_BLOCKED_MESSAGE = "Aguarde a resposta terminar ou pare-a antes de trocar de conversa.";

/** @param {string | null | undefined} chatId */
const norm = (chatId) => chatId || null;

/**
 * True when the screen still shows the chat that asked for the answer (same project, same conversation).
 * A new chat without a file is `null`, the same as `""` or `undefined`.
 * @param {string} slug
 * @param {string | null | undefined} chatId
 */
export function isChatOrigin(slug, chatId) {
  return Boolean(state.P) && state.P.slug === slug && norm(cs.currentChatFile) === norm(chatId);
}

/**
 * True (and warns) while the conversation on screen is receiving an answer; the caller must not swap it.
 * @param {(message: string) => void} [notify] defaults to the toast
 */
export function chatSwapBlocked(notify) {
  if (!state.P || !isChatStreamingFor(state.P.slug, cs.currentChatFile)) return false;
  if (notify) notify(CHAT_SWAP_BLOCKED_MESSAGE);
  else void import("../shared/dom.js").then(({ showToast }) => showToast(CHAT_SWAP_BLOCKED_MESSAGE, 4000)).catch(() => {});
  return true;
}
