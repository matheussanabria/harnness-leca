// @ts-check
// EP-22 side menu: the menu over the page (phone drawer, tablet and lying phone). While open it behaves as a modal:
// the page behind is inert, Tab stays inside, Esc and the veil close it and the focus goes back to the opener.

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** Controls of the menu that keep it open: the project picker, the host popover and the menu's own button. */
const KEEPS_OPEN = ".hp-trigger, .host-selector, .sb-collapse";

/** Next element for Tab inside a closed circle. @param {number} index @param {number} count @param {boolean} back */
export function trapIndex(index, count, back) {
  if (count <= 0) return -1;
  if (index < 0) return back ? count - 1 : 0;
  return (index + (back ? -1 : 1) + count) % count;
}

/**
 * @param {{ root: HTMLElement, panel: HTMLElement, bar: HTMLElement, veil: HTMLElement, onChange: (open: boolean) => void }} parts
 */
export function createOverlay({ root, panel, bar, veil, onChange }) {
  const doc = root.ownerDocument;
  let open = false;
  /** @type {HTMLElement | null} */ let opener = null;
  /** @type {HTMLElement[]} */ let silenced = [];

  const focusables = () => [.../** @type {NodeListOf<HTMLElement>} */ (panel.querySelectorAll(FOCUSABLE))]
    .filter((el) => el.getClientRects().length > 0);

  /** @param {HTMLElement | null} [from] element that gets the focus back */
  function show(from = null) {
    if (open) return;
    open = true;
    opener = from;
    // Dialogs stay reachable: the project picker is a modal dialog opened from inside this menu.
    silenced = /** @type {HTMLElement[]} */ ([...doc.body.children]).filter((el) => el !== root && el.tagName !== "DIALOG" && !el.inert);
    silenced.push(bar);
    for (const el of silenced) el.inert = true;
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Menu");
    onChange(true);
    /** @type {HTMLElement | null} */ (panel.querySelector(".sb-collapse"))?.focus();
  }

  function hide({ restoreFocus = true } = {}) {
    if (!open) return;
    open = false;
    for (const el of silenced) el.inert = false;
    silenced = [];
    for (const name of ["role", "aria-modal", "aria-label"]) panel.removeAttribute(name);
    onChange(false);
    if (restoreFocus) opener?.focus();
  }

  // Capture phase: it runs before the popovers' own Esc handlers, so it can see that one of them is still open.
  doc.addEventListener("keydown", (event) => {
    if (!open || /** @type {Element} */ (event.target).closest?.("dialog")) return;
    if (event.key === "Escape") {
      if (panel.querySelector('[role="dialog"]:not([hidden])')) return;
      event.preventDefault();
      hide();
    } else if (event.key === "Tab") {
      const list = focusables();
      const next = list[trapIndex(list.indexOf(/** @type {HTMLElement} */ (doc.activeElement)), list.length, event.shiftKey)];
      if (!next) return;
      event.preventDefault();
      next.focus();
    }
  }, true);

  veil.addEventListener("click", () => hide());
  // Bubble phase: the action's own handler has already run, so a dialog it opened keeps the focus.
  panel.addEventListener("click", (event) => {
    const target = /** @type {Element} */ (event.target);
    if (!open || target.closest(KEEPS_OPEN) || !target.closest("a, button")) return;
    hide({ restoreFocus: !doc.querySelector("dialog[open]") });
  });

  return { show, hide, isOpen: () => open };
}
