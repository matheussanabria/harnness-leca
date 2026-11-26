// @ts-check
// EP-22.04: pure keyboard rules of the project picker.

/** Places where the shortcuts belong to whoever is editing: Studio source editor, canvas code editor and canvas views. */
export const NO_SHORTCUT_SELECTOR = ".source-editor, #studioSourceWorkspace, .cv-code-editor, #canvasStage, .canvas-stage, .react-flow";

/** Next active option for an arrow key; circular. -1 when there is nothing to choose. */
export function nextIndex(/** @type {number} */ current, /** @type {number} */ count, /** @type {string} */ key) {
  if (count <= 0) return -1;
  if (key === "ArrowDown") return current < 0 ? 0 : (current + 1) % count;
  if (key === "ArrowUp") return current <= 0 ? count - 1 : current - 1;
  return current;
}

const isTyping = (/** @type {any} */ el) => Boolean(el && (["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || el.isContentEditable));
const isProtected = (/** @type {any} */ el) => Boolean(el?.closest?.(NO_SHORTCUT_SELECTOR));

/**
 * Which global shortcut a keydown is: Ctrl/Cmd+K opens except inside editors and canvas; "/" opens only outside text fields.
 * @param {{ key?: string, ctrlKey?: boolean, metaKey?: boolean, altKey?: boolean, shiftKey?: boolean }} event
 * @param {any} target element that has the focus
 * @returns {"open" | null}
 */
export function shortcutAction(event, target) {
  const key = String(event.key || "").toLowerCase();
  if (isProtected(target)) return null;
  if (key === "k" && (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) return "open";
  if (key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey && !isTyping(target)) return "open";
  return null;
}
