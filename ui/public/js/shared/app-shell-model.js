// @ts-check
// EP-22 side menu: pure rules of the shell. No document or window, so every width rule is testable.

export const COLLAPSED_KEY = "harness_sidebar_collapsed";

/** @typedef {"desktop" | "tablet" | "phone" | "landscape"} ShellMode */

/**
 * Full bar above 1099 px, icon rail from 761 to 1099 px, top bar plus drawer up to 760 px.
 * A lying phone (landscape, up to 500 px tall) keeps the side rail: a top bar would eat its height.
 * @param {{ width: number, height: number }} size @returns {ShellMode}
 */
export function shellMode({ width, height }) {
  if (height <= 500 && width > height) return "landscape";
  if (width <= 760) return "phone";
  if (width <= 1099) return "tablet";
  return "desktop";
}

/**
 * What to draw. `layout` is the room the page reserves; `rail` hides the labels; `open` is the menu over the page
 * (never on desktop, where the collapse button changes the layout itself); `toggle` is the button inside the menu.
 * @param {{ mode: ShellMode, collapsed: boolean, open: boolean }} state
 */
export function shellView({ mode, collapsed, open }) {
  const over = open && mode !== "desktop";
  const full = mode === "desktop" && !collapsed;
  const layout = mode === "phone" ? "bar" : full ? "full" : "rail";
  const rail = !over && layout === "rail";
  const toggle = over
    ? { icon: "fa-xmark", label: "Fechar menu", expanded: true }
    : full
      ? { icon: "fa-angles-left", label: "Recolher menu", expanded: true }
      : { icon: "fa-angles-right", label: mode === "desktop" ? "Expandir menu" : "Abrir menu completo", expanded: false };
  return { layout, rail, open: over, toggle };
}

/** @param {Pick<Storage, "getItem"> | null | undefined} storage */
export function readCollapsed(storage) {
  try {
    return storage?.getItem(COLLAPSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** @param {Pick<Storage, "setItem"> | null | undefined} storage @param {boolean} collapsed */
export function writeCollapsed(storage, collapsed) {
  try {
    storage?.setItem(COLLAPSED_KEY, collapsed ? "1" : "0");
  } catch {
    /* blocked or full storage: the choice lasts only for this page */
  }
}
