// @ts-check
// EP-22.06: rules of the Classify dialog and the metadata save. No DOM: the session below is a small state machine that
// the dialog (projetos-classify-ui.js) paints, so every rule and every error path runs in tests with plain stubs.
// The server stays the authority (POST /api/project/:slug/meta); the checks here only answer at once.
import { MAX_TAGS, MAX_TAG_LENGTH, normalizeTagInput } from "./shared/projetos-model.js";

export const metaUrl = (/** @type {string} */ slug) => `/api/project/${encodeURIComponent(slug)}/meta`;
export const SUGGESTIONS_SHOWN = 8;

/** @typedef {{ category: string | null, tags: string[], pinned: boolean, archived: boolean }} Draft */
/** @typedef {{ tags: string, category: string, form: string }} Errors */
/** @typedef {(url: string, body: Record<string, unknown>) => Promise<{ ok: boolean, status: number, json: () => Promise<any> }>} Post */

/** The editable copy of a project: the list data is never touched until the server accepts the save. @param {any} project @returns {Draft} */
export const draftOf = (project) => ({ category: project.category ?? null, tags: [...(project.tags || [])], pinned: Boolean(project.pinned), archived: Boolean(project.archived) });

/** One tag typed by the user. @param {string[]} tags @param {string} text @returns {{ ok: true, tags: string[] } | { ok: false, error: string }} */
export function addTag(tags, text) {
  const tag = normalizeTagInput(text);
  if (!tag.ok) return { ok: false, error: tag.error === "too-long" ? `A tag tem no máximo ${MAX_TAG_LENGTH} caracteres.` : "Digite uma tag." };
  const value = /** @type {string} */ (tag.value);
  if (tags.includes(value)) return { ok: false, error: "Essa tag já foi adicionada." };
  if (tags.length >= MAX_TAGS) return { ok: false, error: `No máximo ${MAX_TAGS} tags por projeto.` };
  return { ok: true, tags: [...tags, value] };
}

/** Tags already used by other projects, most used first, without the ones in the draft. @param {any[]} projects @param {string[]} chosen */
export function suggestionsFor(projects, chosen) {
  const count = new Map();
  for (const project of projects) for (const tag of project.tags || []) count.set(tag, (count.get(tag) || 0) + 1);
  return [...count].filter(([tag]) => !chosen.includes(tag)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, SUGGESTIONS_SHOWN).map(([tag]) => tag);
}

/** An empty category is allowed ("Sem categoria"); a category outside the taxonomy is not. @param {Draft} draft @param {{ id: string }[]} taxonomy @returns {Partial<Errors>} */
export function validateDraft(draft, taxonomy) {
  /** @type {Partial<Errors>} */ const errors = {};
  if (draft.category !== null && !taxonomy.some((c) => c.id === draft.category)) errors.category = "Escolha uma categoria da lista.";
  if (draft.tags.length > MAX_TAGS) errors.tags = `No máximo ${MAX_TAGS} tags por projeto.`;
  return errors;
}

/** The server names the field as "tags", "tags[2]" or "category"; anything else is a general error. @param {unknown} field */
const fieldOf = (field) => (typeof field === "string" && field.startsWith("tags") ? "tags" : field === "category" ? "category" : "form");

/**
 * Saves a patch. Never throws: a network failure, a refusal or a validation error each come back as data.
 * @param {Post} post @param {string} slug @param {Record<string, unknown>} patch
 * @returns {Promise<{ ok: true, meta: any } | { ok: false, field: "tags" | "category" | "form", message: string }>}
 */
export async function saveMeta(post, slug, patch) {
  let response;
  try {
    response = await post(metaUrl(slug), patch);
  } catch {
    return { ok: false, field: "form", message: "Sem conexão com o servidor. O que você digitou foi mantido." };
  }
  /** @type {any} */ let body = null;
  try { body = await response.json(); } catch { body = null; }
  if (response.ok && body && typeof body === "object") return { ok: true, meta: body };
  if (response.status === 403) return { ok: false, field: "form", message: "A gravação só é permitida neste computador (acesso local)." };
  if (response.status === 400 && body?.error) return { ok: false, field: fieldOf(body.field), message: String(body.error) };
  return { ok: false, field: "form", message: "Não foi possível gravar a classificação. O que você digitou foi mantido." };
}

/** The list after a save: only the four metadata fields change; counts and dates stay. @param {any[]} projects @param {string} slug @param {any} meta */
export const applyMeta = (projects, slug, meta) => projects.map((p) => (p.slug !== slug ? p : {
  ...p, category: meta.category ?? null, tags: [...(meta.tags || [])], pinned: Boolean(meta.pinned), archived: Boolean(meta.archived), invalid: false,
}));

/** What the "..." menu offers for one project (labels follow the current flags). @param {any} project */
export const menuActions = (project) => [
  { action: "classify", icon: "fa-solid fa-tags", label: "Classificar" },
  { action: "pin", icon: "fa-solid fa-thumbtack", label: project.pinned ? "Desafixar" : "Fixar" },
  { action: "archive", icon: "fa-solid fa-box-archive", label: project.archived ? "Desarquivar" : "Arquivar" },
];

/**
 * One open dialog: the draft, the field errors and the save. A failed save keeps the whole draft and offers a retry.
 * @param {{ project: any, taxonomy: { id: string }[], post: Post }} input
 */
export function createSession({ project, taxonomy, post }) {
  const state = { draft: draftOf(project), errors: /** @type {Errors} */ ({ tags: "", category: "", form: "" }), saving: false, retry: false };
  const clear = () => { state.errors = { tags: "", category: "", form: "" }; state.retry = false; };
  return {
    state,
    /** @param {string | null} id */
    setCategory(id) { state.draft.category = id || null; state.errors.category = ""; },
    /** @param {string} text */
    addTag(text) {
      const result = addTag(state.draft.tags, text);
      state.errors.tags = result.ok ? "" : result.error;
      if (result.ok) state.draft.tags = result.tags;
      return result.ok;
    },
    /** @param {string} tag */
    removeTag(tag) { state.draft.tags = state.draft.tags.filter((t) => t !== tag); state.errors.tags = ""; },
    /** @param {"pinned" | "archived"} name @param {boolean} value */
    setFlag(name, value) { state.draft[name] = value; },
    async submit() {
      if (state.saving) return { ok: false, busy: true };
      clear();
      const local = validateDraft(state.draft, taxonomy);
      if (local.category || local.tags) { Object.assign(state.errors, local); return { ok: false }; }
      state.saving = true;
      const result = await saveMeta(post, project.slug, { ...state.draft });
      state.saving = false;
      if (result.ok) return result;
      state.errors[result.field] = result.message;
      state.retry = true;
      return result;
    },
  };
}
