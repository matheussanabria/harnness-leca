// @ts-check
// A chat answer in flight counts as an unsaved change of its project. The project switch already asks the registry
// (`assertCanTransition`), so the user gets the shared "unsaved changes" dialog instead of losing the answer on screen.
import { unsavedChanges } from "../shared/unsaved-changes.js";

export const CHAT_STREAMING_LABEL = "Resposta do chat em andamento";

/**
 * @param {string} slug
 * @param {string | null | undefined} chatId
 * @returns {() => void} releases the mark (call it when the answer ends, even on error)
 */
export function markChatStreaming(slug, chatId) {
  const id = `chat-streaming:${slug}:${chatId || "novo"}`;
  unsavedChanges.mark(id, { label: CHAT_STREAMING_LABEL, projectSlug: slug });
  return () => { unsavedChanges.clear(id); };
}
