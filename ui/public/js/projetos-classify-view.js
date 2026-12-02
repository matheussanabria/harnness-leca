// @ts-check
// EP-22.06: markup of the Classify dialog and of the "..." menu. Strings only; every value from the data goes through esc().
// The shell is drawn once per opening; chips and suggestions are redrawn alone, so the typed text and the focus stay put.
import { esc } from "./shared/dom.js";
import { MAX_TAGS, MAX_TAG_LENGTH } from "./shared/projetos-model.js";
import { menuActions } from "./projetos-classify.js";

const ic = (/** @type {string} */ cls) => `<i class="${esc(cls)}" aria-hidden="true"></i>`;

/** "..." menu of one project. The summary carries data-menu-for so focus can return to it after the dialog closes. @param {any} project */
export function renderMenu(project) {
  const slug = esc(project.slug);
  const items = menuActions(project).map((a) => `<button type="button" class="pj-menu__item" data-menu="${a.action}" data-slug="${slug}">${ic(a.icon)} ${a.label}</button>`).join("");
  return `<details class="pj-menu"><summary class="pj-btn pj-btn--icon" data-menu-for="${slug}" aria-label="Mais ações de ${slug}" title="Mais ações">${ic("fa-solid fa-ellipsis")}</summary>`
    + `<div class="pj-menu__list" role="group" aria-label="Ações de ${slug}">${items}</div></details>`;
}

/** Category as native radios: arrows and Space come free, and the icon plus the text mean colour is never the only cue. @param {any[]} taxonomy @param {string | null} current */
export function renderCategories(taxonomy, current) {
  const options = [{ id: "", label: "Sem categoria", icon: "fa-regular fa-circle" }, ...taxonomy];
  return options.map((c) => `<label class="pj-radio"><input type="radio" name="pjc-category" value="${esc(c.id)}"${(current || "") === c.id ? " checked" : ""}> ${ic(c.icon)} ${esc(c.label)}</label>`).join("");
}

/** Chosen tags as removable chips. @param {string[]} tags */
export function renderTagChips(tags) {
  if (!tags.length) return '<span class="pj-muted">Nenhuma tag.</span>';
  return tags.map((t) => `<span class="pj-active-chip pj-chip--edit">${ic("fa-solid fa-tag")} ${esc(t)}<button type="button" class="pj-chip-x" data-tag-remove="${esc(t)}" aria-label="Remover a tag ${esc(t)}">${ic("fa-solid fa-xmark")}</button></span>`).join("");
}

/** Tags other projects already use. @param {string[]} suggestions */
export function renderSuggestions(suggestions) {
  if (!suggestions.length) return "";
  const buttons = suggestions.map((t) => `<button type="button" class="pj-chip pj-chip--tag" data-tag-add="${esc(t)}">${ic("fa-solid fa-plus")}${esc(t)}</button>`).join("");
  return `<span class="pj-filter-label pj-filter-label--wide" id="pjcSuggLabel">Sugestões</span><div class="pj-chips" role="group" aria-labelledby="pjcSuggLabel">${buttons}</div>`;
}

/** @param {{ project: any, taxonomy: any[], draft: { category: string | null, pinned: boolean, archived: boolean } }} input */
export function renderDialog({ project, taxonomy, draft }) {
  const slug = esc(project.slug);
  const flag = (/** @type {string} */ name, /** @type {boolean} */ on, /** @type {string} */ text) => `<label class="pj-check"><input type="checkbox" data-flag="${name}"${on ? " checked" : ""}> ${text}</label>`;
  return `<form class="pj-dialog__form" id="pjcForm" novalidate>`
    + `<div class="pj-sheet__head"><h2 id="pjcTitle">Classificar: ${slug}</h2><button type="button" class="pj-btn pj-btn--icon" data-pjc="close" aria-label="Fechar">${ic("fa-solid fa-xmark")}</button></div>`
    + `<div class="pj-sheet__body">`
    + `<fieldset class="pj-fieldset"><legend>Categoria</legend><div class="pj-radios">${renderCategories(taxonomy, draft.category)}</div><p class="pj-field-error" id="pjcCatErr" role="alert"></p></fieldset>`
    + `<div class="pj-fieldset"><label for="pjcTagInput" class="pj-legend">Tags</label><div class="pj-chips" id="pjcChips" aria-live="polite"></div>`
    + `<input type="text" id="pjcTagInput" class="pj-input" maxlength="${MAX_TAG_LENGTH + 10}" autocomplete="off" spellcheck="false" aria-describedby="pjcTagHint pjcTagErr" placeholder="Digite e tecle Enter">`
    + `<p class="pj-muted" id="pjcTagHint">Enter adiciona. Até ${MAX_TAGS} tags de ${MAX_TAG_LENGTH} caracteres, em minúsculas.</p><p class="pj-field-error" id="pjcTagErr" role="alert"></p>`
    + `<div class="pj-suggest" id="pjcSugg"></div></div>`
    + `<div class="pj-fieldset pj-flags">${flag("pinned", draft.pinned, "Fixar no seletor")}${flag("archived", draft.archived, "Arquivar")}</div>`
    + `<div class="pj-form-error" id="pjcFormErr" role="alert"></div>`
    + `</div><div class="pj-dialog__foot"><button type="button" class="pj-btn" data-pjc="close">Cancelar</button><button type="submit" class="pj-btn pj-btn--primary" id="pjcSave">Salvar</button></div></form>`;
}
