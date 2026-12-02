// @ts-check
// EP-22.05: data side of the Projetos tab: the single GET /api/projects call, the saved screen state and "Abrir".
// No DOM here, so every flow runs in tests with plain stubs.
import { VIEWS, fromScreenState, toScreenState } from "./shared/projetos-model.js";
import { fetchProjects } from "./shared/project-picker-data.js";
import { ACTIVE_PROJECT_STORAGE_KEY, canonicalProjectSlug } from "./shared/project-selection.js";
import { UNSAVED_CHANGES_ERROR } from "./shared/unsaved-changes.js";
import { homeUrl } from "./shared/app-shell-project.js";

export const SCREEN_ID = "projetos";

/** One call to the API. @param {(url: string) => Promise<any>} fetchImpl */
export async function loadProjects(fetchImpl) {
  const result = await fetchProjects(fetchImpl);
  if (!result.ok) return { ok: false, projects: [], taxonomy: [], invalidCount: 0 };
  return { ok: true, projects: result.projects, taxonomy: result.taxonomy, invalidCount: result.projects.filter((p) => p.invalid).length };
}

/**
 * Saved state, tolerant: a failed load or an invalid value gives the defaults. A first visit (no valid view saved) starts in
 * the table; narrow screens always draw cards, whatever the saved view says.
 * @param {(id: string) => Promise<any>} load
 */
export async function restoreState(load) {
  /** @type {any} */ let raw = null;
  try { raw = await load(SCREEN_ID); } catch { raw = null; }
  const state = fromScreenState(raw);
  if (!VIEWS.includes(raw?.view)) state.view = "table";
  return state;
}

/** JSON-safe patch: texto() fields do not take null, so "no category" is saved as "". @param {any} state */
export function statePatch(state) {
  const clean = toScreenState(state);
  return { ...clean, category: clean.category ?? "" };
}

/** @param {(id: string, patch: any) => Promise<any>} save @param {any} state */
export function persistState(save, state) {
  try { return Promise.resolve(save(SCREEN_ID, statePatch(state))).catch(() => {}); } catch { return Promise.resolve(); }
}

/** The project the user is on: the URL, then the remembered choice, only if it is in the list. @param {string[]} slugs @param {{ url?: string, stored?: string }} from */
export function activeOf(slugs, { url = "", stored = "" } = {}) {
  return [url, stored].map((c) => canonicalProjectSlug(slugs, c)).find(Boolean) || "";
}

/** The browser's own values, read defensively. */
export function browserActive(/** @type {string[]} */ slugs) {
  let url = "", stored = "";
  try { url = new URL(location.href).searchParams.get("p") || ""; } catch {}
  try { stored = localStorage.getItem(ACTIVE_PROJECT_STORAGE_KEY) || ""; } catch {}
  return activeOf(slugs, { url, stored });
}

/**
 * "Abrir": selects the project (the server keeps it as the active one) and goes to Home on it.
 * UNSAVED_CHANGES blocks the switch and nothing is lost: the page stays where it is and says why.
 * @param {{ slug: string, projects: any[], selection: any, navigate: (url: string) => void }} input
 * @returns {Promise<{ ok: true } | { ok: false, message: string }>}
 */
export async function openProject({ slug, projects, selection, navigate }) {
  try {
    selection.configure(projects.map((p) => p.slug));
    const chosen = await selection.select(slug);
    navigate(homeUrl(chosen));
    return { ok: true };
  } catch (error) {
    const err = /** @type {any} */ (error);
    if (err?.code === UNSAVED_CHANGES_ERROR) return { ok: false, message: "Há alterações não salvas. Salve ou descarte antes de trocar de projeto." };
    return { ok: false, message: err?.message || "Não foi possível abrir o projeto." };
  }
}
