// @ts-check
// EP-22.05: page wiring of the Projetos tab: state, one load, events and painting. Markup lives in projetos-view.js
// and projetos-filters.js; network, saved state and "Abrir" live in projetos-data.js; rules in shared/projetos-model.js.
import { facetCounts, filterProjects, sortProjects } from "./shared/projetos-model.js";
import { loadScreen, patchScreen } from "./shared/screen-state.js";
import { projectSelection } from "./shared/project-selection.js";
import { countActive, renderActive, renderFilters } from "./projetos-filters.js";
import { counterText, invalidNotice, renderCards, renderSkeleton, renderState, renderTable } from "./projetos-view.js";
import { applyMeta } from "./projetos-classify.js";
import { openProjectCreate } from "./shared/project-create-dialog.js";
import { mountClassify } from "./projetos-classify-ui.js";
import { browserActive, loadProjects, openProject, persistState, restoreState } from "./projetos-data.js";

const WIDE_QUERY = "(min-width: 1024px)"; // the table needs the room; below it only cards (RF2)
const FOCUS_KEYS = ["cat", "tag", "archived", "sort", "remove", "action", "open", "view"];
const REGIONS = "#pjFilters, #pjSheetBody, #pjActive, #pjList, #pjViews";
const el = (/** @type {EventTarget | null} */ target) => /** @type {HTMLElement} */ (target);

/**
 * @param {Document} doc
 * @param {{ fetchImpl?: (url: string) => Promise<any>, load?: Function, save?: (id: string, patch: any) => Promise<any>, selection?: any, navigate?: (url: string) => void, post?: import("./projetos-classify.js").Post }} [deps]
 */
export function startProjetosPage(doc = document, deps = {}) {
  const { fetchImpl = (/** @type {string} */ url) => fetch(url), load = loadScreen, save = patchScreen, selection = projectSelection, navigate = (/** @type {string} */ url) => location.assign(url), post } = deps;
  const $ = (/** @type {string} */ id) => /** @type {HTMLElement} */ (doc.getElementById(id));
  const media = doc.defaultView?.matchMedia?.(WIDE_QUERY);
  const state = { query: "", category: /** @type {string | null} */ (null), tags: /** @type {string[]} */ ([]), showArchived: false, sortField: "lastChatAt", sortAsc: false, view: "table", status: "loading", data: /** @type {any} */ (null), invalidCount: 0, expanded: false, message: "" };
  const wide = () => (media ? media.matches : true);
  const active = (/** @type {any[]} */ projects) => browserActive(projects.map((p) => p.slug));

  function compute() {
    const projects = state.data?.projects || [];
    const taxonomy = state.data?.taxonomy || [];
    const filters = { query: state.query, category: state.category, tags: state.tags, showArchived: state.showArchived };
    const visible = sortProjects(filterProjects(projects, filters, { categories: taxonomy }), { field: state.sortField, asc: state.sortAsc });
    const universe = projects.filter((p) => state.showArchived || !p.archived).length;
    return { projects, taxonomy, filters, visible, universe, facets: state.data ? facetCounts(projects, filters, { categories: taxonomy }) : null };
  }

  /** Repainting a region drops the focused element: put the focus back on its twin, or on the search field. */
  function keepFocus(/** @type {() => void} */ paint) {
    const focused = el(doc.activeElement);
    const key = FOCUS_KEYS.find((k) => focused?.dataset && k in focused.dataset);
    const scope = key ? focused.closest(REGIONS)?.id : "";
    paint();
    if (!key || !scope) return;
    const twin = $(scope).querySelector(`[data-${key}="${CSS.escape(focused.dataset[key] || "")}"]`);
    el(twin || $("pjSearch")).focus();
  }

  function paintList(/** @type {ReturnType<typeof compute>} */ c, /** @type {boolean} */ table) {
    if (state.status === "loading") return renderSkeleton();
    if (!state.data) return renderState("error");
    if (!c.projects.length) return renderState("empty-all");
    if (!c.visible.length) return renderState("empty-filter", state.query);
    const args = { projects: c.visible, taxonomy: c.taxonomy, activeSlug: active(c.projects) };
    return table ? renderTable({ ...args, sortField: state.sortField, sortAsc: state.sortAsc }) : renderCards(args);
  }

  function render() {
    const c = compute();
    const loading = state.status === "loading";
    const noData = !state.data;
    const table = wide() && state.view === "table";
    const filterHtml = renderFilters({ filters: c.filters, facets: c.facets, taxonomy: c.taxonomy, expanded: state.expanded, disabled: loading || noData });
    keepFocus(() => {
      $("pjFilters").innerHTML = filterHtml;
      $("pjSheetBody").innerHTML = filterHtml;
      $("pjActive").innerHTML = renderActive(c.filters, c.taxonomy);
      $("pjList").innerHTML = paintList(c, table);
    });
    $("pjActive").hidden = !$("pjActive").innerHTML;
    $("pjList").setAttribute("aria-busy", String(loading));
    const mine = active(c.projects);
    $("pjCount").textContent = loading ? "Carregando projetos…" : noData ? "Projetos indisponíveis." : counterText(c.visible.length, c.universe);
    $("pjSub").textContent = loading ? "Carregando projetos…" : noData ? "Não foi possível carregar a lista." : `${c.projects.length} projetos no harness${mine ? ` · ativo: ${mine}` : ""}`;
    paintNotice();
    const n = countActive(c.filters);
    $("pjFiltersLabel").textContent = n ? `Filtros (${n})` : "Filtros";
    $("pjSheetDone").textContent = loading ? "Ver resultados" : `Ver ${c.visible.length} ${c.visible.length === 1 ? "resultado" : "resultados"}`;
    $("pjSearch").toggleAttribute("disabled", loading);
    if (/** @type {HTMLInputElement} */ ($("pjSearch")).value !== state.query) /** @type {HTMLInputElement} */ ($("pjSearch")).value = state.query;
    /** @type {HTMLSelectElement} */ ($("pjSort")).value = state.sortField;
    doc.querySelectorAll("#pjViews [data-view]").forEach((b) => b.setAttribute("aria-pressed", String(el(b).dataset.view === (table ? "table" : "cards"))));
  }

  /** The message is plain text; only the invalid-metadata warning (our own markup, numbers only) is HTML. */
  function paintNotice() {
    const text = state.message || (state.status === "error" && state.data ? "Não foi possível atualizar a lista; mostrando a anterior." : "");
    if (text) $("pjNotice").textContent = text;
    else $("pjNotice").innerHTML = invalidNotice(state.invalidCount);
    $("pjNotice").hidden = !$("pjNotice").textContent;
  }

  /** A saved classification: list, facet counts and notice repaint from the new data, no reload. The header picker asks the API again every time it opens. */
  function onSaved(/** @type {string} */ slug, /** @type {any} */ meta) {
    if (!state.data) return;
    const projects = applyMeta(state.data.projects, slug, meta);
    state.data = { ...state.data, projects };
    state.invalidCount = projects.filter((p) => p.invalid).length;
    state.message = "";
    render();
  }
  const classify = mountClassify({
    doc, post, onSaved, getData: () => ({ projects: state.data?.projects || [], taxonomy: state.data?.taxonomy || [] }),
    onNotice: (text) => { state.message = text; render(); }, focusFallback: () => $("pjSearch"),
  });

  const commit = () => { render(); void persistState(save, state); };
  const clearFilters = () => { Object.assign(state, { query: "", category: null, tags: [], showArchived: false }); commit(); };

  async function loadList() {
    state.status = "loading";
    render();
    const result = await loadProjects(fetchImpl);
    if (result.ok) Object.assign(state, { data: { projects: result.projects, taxonomy: result.taxonomy }, invalidCount: result.invalidCount, status: "ready" });
    else state.status = "error";
    render();
  }

  /** EP-22.07: creates, selects and shows the new project without leaving the tab. */
  async function createNew(/** @type {string} */ name) {
    const slug = await openProjectCreate({ name, doc });
    if (!slug) return;
    Object.assign(state, { query: "", category: null, tags: [], showArchived: false, message: `Projeto ${slug} criado.` });
    try {
      selection.configure([...(state.data?.projects || []).map((/** @type {any} */ p) => p.slug), slug]);
      await selection.select(slug);
      state.message = `Projeto ${slug} criado e selecionado.`;
    } catch {
      state.message = `Projeto ${slug} criado. Salve as alterações pendentes antes de abri-lo.`;
    }
    void persistState(save, state);
    await loadList();
  }

  function onFilterClick(/** @type {Event} */ event) {
    const target = el(event.target);
    const cat = target.closest("[data-cat]");
    const tag = /** @type {HTMLElement | null} */ (target.closest("[data-tag]"));
    if (cat) state.category = el(cat).dataset.cat || null;
    else if (tag) {
      const name = tag.dataset.tag || "";
      if (tag.getAttribute("aria-disabled") === "true") return; // dimmed: it would leave no result
      state.tags = state.tags.includes(name) ? state.tags.filter((t) => t !== name) : [...state.tags, name];
    } else if (target.closest('[data-action="toggle-tags"]')) {
      state.expanded = !state.expanded;
      return render();
    } else return;
    commit();
  }

  /** Radiogroup: arrows move and choose, as native radios do. */
  function onFilterKey(/** @type {KeyboardEvent} */ event) {
    const radio = el(event.target).closest('[role="radio"]');
    const step = /** @type {Record<string, number>} */ ({ ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 })[event.key];
    if (!radio || !step) return;
    event.preventDefault();
    const radios = [...el(radio.parentElement).querySelectorAll('[role="radio"]:not([disabled])')];
    el(radios[(radios.indexOf(radio) + step + radios.length) % radios.length]).click();
  }

  function onRemove(/** @type {HTMLElement} */ chip) {
    const { remove, value = "" } = chip.dataset;
    if (remove === "query") state.query = "";
    else if (remove === "cat") state.category = null;
    else if (remove === "tag") state.tags = state.tags.filter((t) => t !== value);
    else state.showArchived = false;
    commit();
  }

  async function onListClick(/** @type {Event} */ event) {
    const target = el(event.target);
    const open = /** @type {HTMLElement | null} */ (target.closest("[data-open]"));
    const sort = /** @type {HTMLElement | null} */ (target.closest("[data-sort]"));
    const action = /** @type {HTMLElement | null} */ (target.closest("[data-action]"))?.dataset.action;
    const menuItem = /** @type {HTMLElement | null} */ (target.closest("[data-menu]"));
    if (menuItem) {
      menuItem.closest("details")?.removeAttribute("open");
      classify.run(menuItem.dataset.menu || "", menuItem.dataset.slug || "");
    } else if (open) {
      state.message = "";
      const result = await openProject({ slug: open.dataset.open || "", projects: state.data?.projects || [], selection, navigate });
      if (!result.ok) { state.message = result.message; render(); }
    } else if (sort) {
      const field = sort.dataset.sort || "lastChatAt";
      if (field === state.sortField) state.sortAsc = !state.sortAsc;
      else Object.assign(state, { sortField: field, sortAsc: field === "slug" });
      commit();
    } else if (action === "retry") void loadList();
    else if (action === "clear-filters") clearFilters();
    else if (action === "create") void createNew("");
    else if (action === "create-query") void createNew(state.query.trim());
  }

  const sheet = /** @type {HTMLDialogElement} */ (/** @type {unknown} */ ($("pjSheet")));
  for (const id of ["pjFilters", "pjSheetBody"]) {
    $(id).addEventListener("click", onFilterClick);
    $(id).addEventListener("keydown", (e) => onFilterKey(/** @type {KeyboardEvent} */ (e)));
    $(id).addEventListener("change", (e) => {
      if (!el(e.target).matches("[data-archived]")) return;
      state.showArchived = /** @type {HTMLInputElement} */ (e.target).checked;
      commit();
    });
  }
  $("pjActive").addEventListener("click", (e) => {
    const chip = el(e.target).closest("[data-remove]");
    if (chip) onRemove(el(chip));
    else if (el(e.target).closest('[data-action="clear-filters"]')) clearFilters();
  });
  $("pjList").addEventListener("click", (e) => void onListClick(e));
  $("pjSearch").addEventListener("input", (e) => { state.query = /** @type {HTMLInputElement} */ (e.target).value; commit(); });
  $("pjSort").addEventListener("change", (e) => {
    const field = /** @type {HTMLSelectElement} */ (e.target).value;
    Object.assign(state, { sortField: field, sortAsc: field === "slug" });
    commit();
  });
  $("pjViews").addEventListener("click", (e) => {
    const view = /** @type {HTMLElement | null} */ (el(e.target).closest("[data-view]"))?.dataset.view;
    if (view) { state.view = view; commit(); }
  });
  doc.getElementById("pjNew")?.addEventListener("click", () => void createNew(""));
  $("pjRefresh").addEventListener("click", () => void loadList());
  $("pjFiltersBtn").addEventListener("click", () => sheet.showModal());
  $("pjSheetClose").addEventListener("click", () => sheet.close());
  $("pjSheetDone").addEventListener("click", () => sheet.close());
  sheet.addEventListener("close", () => $("pjFiltersBtn").focus());
  media?.addEventListener?.("change", render);

  // Capture phase: "/" focuses the search here before the picker (a bubbling listener) takes the same key.
  doc.addEventListener("keydown", (event) => {
    const focused = el(doc.activeElement);
    const typing = focused && (["INPUT", "TEXTAREA", "SELECT"].includes(focused.tagName) || focused.isContentEditable);
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || typing || doc.querySelector("dialog[open]")) return;
    event.preventDefault();
    $("pjSearch").focus();
  }, true);
  $("pjList").addEventListener("keydown", (e) => { // Esc closes an open "..." menu and keeps the focus on its button
    const menu = el(e.target).closest("details.pj-menu[open]");
    if (!menu || /** @type {KeyboardEvent} */ (e).key !== "Escape") return;
    menu.removeAttribute("open");
    el(menu.querySelector("summary")).focus();
  });
  doc.addEventListener("click", (event) => { // an open "..." menu closes on a click elsewhere
    doc.querySelectorAll("details.pj-menu[open]").forEach((d) => { if (!d.contains(/** @type {Node} */ (event.target))) d.removeAttribute("open"); });
  });

  render();
  const ready = restoreState((id) => load(id)).then((saved) => { Object.assign(state, saved); return loadList(); });
  return { state, render, ready };
}
