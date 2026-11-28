// @ts-check
// EP-22 side menu: the active project on screens that have no project list. A hidden <select> feeds the 22.04
// picker, and choosing a project there opens Home on that project.
import { canonicalProjectSlug, ACTIVE_PROJECT_STORAGE_KEY } from "./project-selection.js";

/** @typedef {{ projects?: string[], active?: string, personal?: { slug: string, titulo: string } | null }} AppState */

/** Projects plus the personal workspace, as options. @param {AppState} state */
export function projectChoices(state) {
  const list = (state.projects || []).map((slug) => ({ value: slug, label: slug }));
  return state.personal ? [...list, { value: state.personal.slug, label: state.personal.titulo }] : list;
}

/** Same order as Home: the URL, the remembered choice, then the server's active project. @param {AppState} state @param {{ url?: string, stored?: string }} [from] */
export function activeChoice(state, { url = "", stored = "" } = {}) {
  const slugs = projectChoices(state).map((c) => c.value);
  return [url, stored, state.active || ""].map((c) => canonicalProjectSlug(slugs, c)).find(Boolean) || slugs[0] || "";
}

/** Home on a project. */
export const homeUrl = (/** @type {string} */ slug) => `/?p=${encodeURIComponent(slug)}`;

function readStored() {
  try { return localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || ""; } catch { return ""; }
}

/**
 * @param {HTMLElement} container
 * @param {{ ctrlK?: boolean, fetchImpl?: (url: string) => Promise<any>, navigate?: (url: string) => void }} [options]
 *   ctrlK false: the page already owns that shortcut.
 */
export function mountNavigatingSelect(container, { ctrlK = true, fetchImpl = (url) => fetch(url), navigate = (url) => location.assign(url) } = {}) {
  const doc = container.ownerDocument;
  const select = doc.createElement("select");
  select.setAttribute("aria-label", "Projeto ativo");
  select.dataset.projectPicker = "navigate";
  if (!ctrlK) select.dataset.projectPickerCtrlk = "off";
  select.addEventListener("change", () => { if (select.value) navigate(homeUrl(select.value)); });
  container.prepend(select);

  const ready = (async () => {
    try {
      const response = await fetchImpl("/api/state");
      if (!response.ok) return;
      const state = await response.json();
      select.replaceChildren(...projectChoices(state).map(({ value, label }) => {
        const option = doc.createElement("option");
        option.value = value;
        option.textContent = label;
        return option;
      }));
      select.value = activeChoice(state, { url: new URL(location.href).searchParams.get("p") || "", stored: readStored() });
      select.dispatchEvent(new Event("harness:project-sync")); // the picker repaints its button
    } catch {
      /* the picker still loads the full list from /api/projects when it opens */
    }
  })();
  return { select, ready };
}
