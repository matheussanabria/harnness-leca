// @ts-check
// Move/copy dialog of the Canvas catalog (EP-25.13). Preview first, explicit confirmation for a move, failures stay
// inside the dialog, focus is trapped and Escape closes. All markup and rules live in design-canvas-ownership-view.js.
import { canSubmit, dialogHtml, errorMessage, previewHtml } from "./design-canvas-ownership-view.js";

const FOCUSABLE = "select, input, button:not([disabled])";

/**
 * @param {{ mode: "move" | "copy", item: { artifactId: string, title: string, owner: string },
 *   api: ReturnType<import("./design-canvas-ownership-api.js").createOwnershipApi>,
 *   onDone: (result: { mode: "move" | "copy", id: string, to: string, logId?: number }) => void,
 *   doc?: Document, opener?: HTMLElement | null }} options
 * @returns {Promise<() => void>} close function (also called by Cancel, Escape and a click on the backdrop)
 */
export async function openOwnershipDialog({ mode, item, api, onDone, doc = document, opener = null }) {
  const { list, personalSlug } = await api.destinations();
  const destinations = list.filter((d) => d.slug !== item.owner);

  const wrap = doc.createElement("div");
  wrap.innerHTML = dialogHtml({ title: item.title, mode, destinations });
  const root = /** @type {HTMLElement} */ (wrap.firstElementChild);
  doc.body.appendChild(root);
  const q = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (root.querySelector(sel));
  const select = /** @type {HTMLSelectElement} */ (q("[data-own-dest]"));
  const area = q("[data-own-preview]");
  const go = /** @type {HTMLButtonElement} */ (q("[data-own-go]"));

  /** @type {{ canProceed?: boolean } | null} */
  let preview = null;
  let busy = false;
  let seq = 0;
  const confirmed = () => /** @type {HTMLInputElement | null} */ (area.querySelector("[data-own-confirm]"))?.checked === true;
  const sync = () => { go.disabled = !canSubmit({ mode, preview, confirmed: confirmed(), busy }); };

  function close() {
    doc.removeEventListener("keydown", onKey, true);
    root.remove();
    opener?.focus?.();
  }

  /** @param {KeyboardEvent} event */
  function onKey(event) {
    if (event.key === "Escape") { event.stopPropagation(); close(); return; }
    if (event.key !== "Tab") return;
    const items = /** @type {HTMLElement[]} */ ([...root.querySelectorAll(FOCUSABLE)]);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = doc.activeElement;
    if (event.shiftKey && active === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && active === last) { event.preventDefault(); first.focus(); }
  }

  async function refresh() {
    const mine = ++seq; // a slow answer for a previous destination must never overwrite the current one
    preview = null;
    area.innerHTML = '<p class="own-muted"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Calculando prévia…</p>';
    sync();
    try {
      const result = await api.preview(item.artifactId, select.value, mode);
      if (mine !== seq) return;
      preview = result;
      area.innerHTML = previewHtml(result, personalSlug);
    } catch (error) {
      if (mine !== seq) return;
      area.innerHTML = `<div class="own-sec own-bad" role="alert">${errorMessage(/** @type {any} */ (error))}</div>`;
    }
    sync();
  }

  async function submit() {
    if (!canSubmit({ mode, preview, confirmed: confirmed(), busy })) return;
    busy = true;
    sync();
    const to = select.value;
    try {
      const result = mode === "move" ? await api.move(item.artifactId, to) : await api.copy(item.artifactId, to);
      close();
      onDone({ mode, id: item.artifactId, to, logId: result.logId });
    } catch (error) {
      busy = false;
      area.insertAdjacentHTML("beforeend", `<div class="own-sec own-bad" role="alert">${errorMessage(/** @type {any} */ (error))}</div>`);
      sync();
    }
  }

  root.addEventListener("click", (event) => {
    const target = /** @type {Element} */ (event.target);
    if (target.hasAttribute("data-own-overlay") || target.closest("[data-own-cancel]")) close();
    else if (target.closest("[data-own-go]")) void submit();
  });
  root.addEventListener("change", (event) => {
    const target = /** @type {Element} */ (event.target);
    if (target === select) void refresh();
    else if (target.hasAttribute("data-own-confirm")) sync();
  });
  doc.addEventListener("keydown", onKey, true);

  if (!destinations.length) {
    area.innerHTML = '<p class="own-muted">Não há outro projeto para onde levar este item.</p>';
  } else {
    await refresh();
  }
  select.focus();
  return close;
}
