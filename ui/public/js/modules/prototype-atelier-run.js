// @ts-check
// Run mode: a prototype converted from a site keeps the site itself (`site/`), and the Atelier can run it live in the
// sandbox with mocked data. Edit mode is the editable snapshot; the two share the same iframe.
import { $ } from "../shared/dom.js";

export const runState = { on: false };

const EDIT_ONLY = ["btnAtelierInspector", "btnAtelierModeCanvas", "btnAtelierPlay"];

/** URL the iframe loads: the live site while running, otherwise the editable screen. @param {string} slug @param {string} protoId @param {string} screen */
export function frameUrl(slug, protoId, screen) {
  const base = `/api/project/${encodeURIComponent(slug)}/design/prototypes/${encodeURIComponent(protoId)}`;
  return runState.on ? `${base}/site/` : `${base}/render/${encodeURIComponent(screen)}`;
}

/** @param {HTMLElement} button */
function paint(button) {
  button.classList.toggle("active", runState.on);
  button.setAttribute("aria-pressed", String(runState.on));
  button.innerHTML = runState.on ? '<i class="fa-solid fa-pen-ruler"></i> Editar' : '<i class="fa-solid fa-circle-play"></i> Executar';
  button.title = runState.on ? "Voltar para a versão editável" : "Executar o site com scripts e dados de exemplo (nada é salvo)";
  for (const id of EDIT_ONLY) { const other = /** @type {HTMLButtonElement | null} */ ($(id)); if (other) other.disabled = runState.on; }
  $("atelierFrameContainer")?.classList.toggle("is-running", runState.on);
}

/** Wires the Executar/Editar button (present only when the prototype kept a site). @param {() => void} reload */
export function setupRunToggle(reload) {
  runState.on = false;
  const button = $("btnAtelierRun");
  if (!button) return;
  button.addEventListener("click", () => { runState.on = !runState.on; paint(button); reload(); });
}
