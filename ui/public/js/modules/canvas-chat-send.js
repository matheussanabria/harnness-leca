// @ts-check
// Lets an island send a message to the Studio chat by itself (EP-21.05: the automatic repair of an invalid diagram).
// It uses the same pipeline as the Send button, so the message gets the canvas rules and shows up in the history. The
// bubble shows `displayText` (a short, honest note that the message is automatic) while the model gets the full text.
export const CHAT_SEND_EVENT = "harness:chat-send";
const SEND_MAX = 8000;
const DISPLAY_MAX = 200;

/**
 * @param {Event} event
 * @param {string} boardId only the board that is open may speak: a stale island is ignored
 * @param {Document} doc @param {Window & { sendChatMessage?: (presentation: string, options?: { displayText?: string }) => unknown }} win
 */
export function sendChatFromEvent(event, boardId, doc = document, win = window) {
  const detail = /** @type {CustomEvent} */ (event).detail;
  if (!detail || detail.boardId !== boardId || typeof detail.text !== "string") return false;
  const text = detail.text.slice(0, SEND_MAX);
  const input = /** @type {HTMLTextAreaElement | null} */ (doc.getElementById("studioChatInput"));
  if (!text.trim() || !input || typeof win.sendChatMessage !== "function") return false;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  const displayText = typeof detail.displayText === "string" ? detail.displayText.slice(0, DISPLAY_MAX) : undefined;
  void win.sendChatMessage("studio", displayText ? { displayText } : {});
  return true;
}