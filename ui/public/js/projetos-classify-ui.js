// @ts-check
// EP-22.06: the Classify dialog (native <dialog>, focus trapped by showModal, Esc closes) and the quick actions of the
// "..." menu. It paints the session of projetos-classify.js; the page decides what to do with the saved metadata (onSaved).
import { esc } from "./shared/dom.js";
import { createSession, saveMeta, suggestionsFor } from "./projetos-classify.js";
import { renderDialog, renderSuggestions, renderTagChips } from "./projetos-classify-view.js";

/** @type {import("./projetos-classify.js").Post} */
export const defaultPost = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/**
 * @param {{ doc: Document, getData: () => { projects: any[], taxonomy: any[] }, post?: import("./projetos-classify.js").Post,
 *   onSaved: (slug: string, meta: any) => void, onNotice: (text: string) => void, focusFallback: () => HTMLElement | null }} deps
 */
export function mountClassify({ doc, getData, post = defaultPost, onSaved, onNotice, focusFallback }) {
  const dialog = doc.createElement("dialog");
  Object.assign(dialog, { id: "pjClassify", className: "pj-dialog" });
  dialog.setAttribute("aria-labelledby", "pjcTitle");
  doc.body.append(dialog);
  /** @type {ReturnType<typeof createSession> | null} */ let session = null;
  let slug = "";
  const $ = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (dialog.querySelector(selector));
  const input = () => /** @type {HTMLInputElement} */ ($("#pjcTagInput"));

  /** Focus goes back to the "..." button of the project; if the list no longer shows it, to the search field. */
  function focusTrigger() {
    const trigger = doc.querySelector(`summary[data-menu-for="${CSS.escape(slug)}"]`);
    /** @type {HTMLElement | null} */ (trigger || focusFallback())?.focus();
  }

  function paintTags() {
    if (!session) return;
    $("#pjcChips").innerHTML = renderTagChips(session.state.draft.tags);
    $("#pjcSugg").innerHTML = renderSuggestions(suggestionsFor(getData().projects.filter((p) => p.slug !== slug), session.state.draft.tags));
  }

  function paintStatus() {
    if (!session) return;
    const { errors, saving, retry } = session.state;
    $("#pjcCatErr").textContent = errors.category;
    $("#pjcTagErr").textContent = errors.tags;
    input().toggleAttribute("aria-invalid", Boolean(errors.tags));
    $("#pjcFormErr").innerHTML = errors.form ? `<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ${esc(errors.form)}${retry ? ' <button type="button" class="pj-btn" data-pjc="retry">Tentar de novo</button>' : ""}` : "";
    const save = /** @type {HTMLButtonElement} */ ($("#pjcSave"));
    save.disabled = saving;
    save.setAttribute("aria-busy", String(saving));
    save.textContent = saving ? "Salvando…" : "Salvar";
  }

  /** @param {any} project */
  function open(project) {
    const { taxonomy } = getData();
    slug = project.slug;
    session = createSession({ project, taxonomy, post });
    dialog.innerHTML = renderDialog({ project, taxonomy, draft: session.state.draft });
    paintTags();
    paintStatus();
    dialog.showModal();
    /** @type {HTMLElement} */ ($('input[name="pjc-category"]:checked') || $('input[name="pjc-category"]')).focus();
  }

  async function submit() {
    if (!session || session.state.saving) return;
    const typed = input().value;
    if (typed.trim()) { // a tag typed but not confirmed is part of what the user meant to save
      if (!session.addTag(typed)) { paintStatus(); return input().focus(); }
      input().value = "";
      paintTags();
    }
    const pending = session.submit();
    paintStatus();
    const result = await pending;
    paintStatus();
    if (result.ok && "meta" in result) {
      onSaved(slug, result.meta);
      return dialog.close();
    }
    const { errors } = session.state;
    if (errors.tags) input().focus();
    else if (errors.category) /** @type {HTMLElement} */ ($('input[name="pjc-category"]')).focus();
    else /** @type {HTMLElement | null} */ (dialog.querySelector('[data-pjc="retry"]'))?.focus();
  }

  /** @param {string} tag */
  function addFrom(tag) {
    if (!session) return;
    if (session.addTag(tag)) input().value = "";
    paintTags();
    paintStatus();
    input().focus();
  }

  dialog.addEventListener("click", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    const remove = target.closest("[data-tag-remove]");
    const add = target.closest("[data-tag-add]");
    if (target.closest('[data-pjc="close"]')) dialog.close();
    else if (target.closest('[data-pjc="retry"]')) void submit();
    else if (remove && session) { session.removeTag(/** @type {HTMLElement} */ (remove).dataset.tagRemove || ""); paintTags(); paintStatus(); input().focus(); }
    else if (add) addFrom(/** @type {HTMLElement} */ (add).dataset.tagAdd || "");
  });
  dialog.addEventListener("change", (event) => {
    const target = /** @type {HTMLInputElement} */ (event.target);
    if (!session) return;
    if (target.name === "pjc-category") session.setCategory(target.value);
    else if (target.dataset.flag === "pinned" || target.dataset.flag === "archived") session.setFlag(target.dataset.flag, target.checked);
    paintStatus();
  });
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || /** @type {HTMLElement} */ (event.target).id !== "pjcTagInput") return;
    event.preventDefault(); // Enter adds the tag; it must not submit the form
    addFrom(input().value);
  });
  dialog.addEventListener("submit", (event) => { event.preventDefault(); void submit(); });
  dialog.addEventListener("close", () => { session = null; focusTrigger(); });

  /** Fixar and Arquivar save at once, with only the flag that changed. @param {"pin" | "archive"} action @param {any} project */
  async function quick(action, project) {
    slug = project.slug;
    const result = await saveMeta(post, project.slug, action === "pin" ? { pinned: !project.pinned } : { archived: !project.archived });
    if (result.ok) { onNotice(""); onSaved(project.slug, result.meta); } else onNotice(`${project.slug}: ${result.message}`);
    focusTrigger();
  }

  /** @param {string} action @param {string} projectSlug */
  function run(action, projectSlug) {
    const project = getData().projects.find((p) => p.slug === projectSlug);
    if (!project) return;
    if (action === "classify") open(project);
    else if (action === "pin" || action === "archive") void quick(action, project);
  }
  return { run, dialog };
}
