// @ts-check
// EP-22.04: searchable project picker. Mountable next to any project <select>, which stays (hidden) as the source of
// the active project and of the fallback list. Opening shows that list at once; GET /api/projects completes it.
import { projectSelection } from "./project-selection.js";
import { NO_SHORTCUT_SELECTOR, nextIndex, shortcutAction } from "./project-picker-keys.js";
import { buildSections, chooseProject, fetchProjects, mergeWithOptions, reducedProjects } from "./project-picker-data.js";
import { openProjectCreate } from "./project-create-dialog.js";
import { renderBody, renderChips, renderPanel, renderTrigger } from "./project-picker-view.js";

/**
 * @param {HTMLSelectElement} select
 * @param {{ fetchImpl?: (url: string) => Promise<any>, selection?: typeof projectSelection }} [options]
 * @returns {{ open: () => void, trigger: HTMLButtonElement } | null}
 */
export function mountProjectPicker(select, { fetchImpl = (url) => fetch(url), selection = projectSelection } = {}) {
  if (!select || select.dataset.projectPickerReady) return null;
  const doc = select.ownerDocument;
  const state = { query: "", category: /** @type {string | null} */ (null), activeIndex: 0, status: "loading", data: /** @type {any} */ (null), sections: /** @type {any[]} */ ([]), count: 0 };

  const trigger = doc.createElement("button");
  trigger.type = "button";
  trigger.className = "hp-trigger";
  trigger.setAttribute("aria-haspopup", "dialog");
  const dialog = doc.createElement("dialog");
  dialog.className = "hp-dialog";
  dialog.setAttribute("aria-label", "Trocar de projeto");

  const options = () => [...select.options].map((o) => ({ value: o.value, label: o.textContent || "" }));
  const activeSlug = () => selection.activeProject || select.value;
  const find = (/** @type {string} */ sel) => /** @type {HTMLElement} */ (dialog.querySelector(sel));

  function refreshTrigger() {
    const slug = activeSlug();
    const label = options().find((o) => o.value === slug)?.label.trim() || slug;
    trigger.innerHTML = renderTrigger({ label });
    trigger.title = `Trocar de projeto (atual: ${label})`;
  }

  /** Recomputes the sections and paints only the result region, so the search field keeps focus and caret. */
  function paint() {
    const reduced = !state.data;
    const projects = reduced ? reducedProjects(options()) : mergeWithOptions(state.data.projects, options());
    const taxonomy = state.data?.taxonomy || [];
    const built = buildSections({ projects, taxonomy, query: state.query, category: state.category, activeSlug: activeSlug(), reduced });
    Object.assign(state, built);
    const total = built.sections.reduce((n, s) => n + s.items.length, 0);
    state.activeIndex = total ? Math.min(Math.max(state.activeIndex, 0), total - 1) : -1;
    find(".hp-body").innerHTML = renderBody({ ...state, taxonomy, reduced, activeSlug: activeSlug() });
    find(".hp-count").textContent = built.count === 1 ? "1 projeto" : `${built.count} projetos`;
    markActive();
  }

  function markActive() {
    const input = find(".hp-input");
    dialog.querySelectorAll(".hp-option").forEach((el, i) => {
      el.classList.toggle("is-active", i === state.activeIndex);
      el.setAttribute("aria-selected", String(i === state.activeIndex));
    });
    const current = dialog.querySelector(`#hp-opt-${state.activeIndex}`);
    if (current) {
      input.setAttribute("aria-activedescendant", current.id);
      current.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  /** The frame changes only when the mode changes (reduced to full), keeping the typed text. */
  function frame() {
    dialog.innerHTML = renderPanel({ taxonomy: state.data?.taxonomy || [], category: state.category, reduced: !state.data });
    /** @type {HTMLInputElement} */ (find(".hp-input")).value = state.query;
  }

  async function load() {
    state.status = "loading";
    paint();
    const result = await fetchProjects(fetchImpl);
    const hadData = Boolean(state.data);
    if (result.ok) state.data = { projects: result.projects, taxonomy: result.taxonomy };
    state.status = result.ok ? "ready" : "error";
    if (!dialog.open) return;
    if (!hadData && state.data) {
      frame();
      find(".hp-input").focus();
    }
    paint();
  }

  function open() {
    if (dialog.open || doc.querySelector("dialog[open]")) return;
    if (doc.pointerLockElement) doc.exitPointerLock?.();
    Object.assign(state, { query: "", category: null, activeIndex: 0, status: "loading" });
    frame();
    dialog.showModal();
    find(".hp-input").focus();
    void load();
  }

  function close() {
    if (dialog.open) dialog.close();
    trigger.focus();
  }

  function choose(/** @type {string} */ slug) {
    const current = activeSlug();
    close();
    // data-project-picker="navigate" (screens without a project list): choosing opens Home, even on the same project.
    chooseProject(select, slug, { current: select.dataset.projectPicker === "navigate" ? "" : current });
    refreshTrigger();
  }

  /** EP-22.07: creates the missing project and switches to it. */
  async function create() {
    const name = state.query.trim();
    close();
    const slug = await openProjectCreate({ name, doc, fetchImpl: (url, init) => fetch(url, init) });
    if (!slug) return;
    selection.configure([...selection.projects, slug], selection.personalSlug);
    chooseProject(select, slug, { current: "" });
    refreshTrigger();
  }

  dialog.addEventListener("input", (event) => {
    state.query = /** @type {HTMLInputElement} */ (event.target).value;
    state.activeIndex = 0;
    paint();
  });

  dialog.addEventListener("click", (event) => {
    const target = /** @type {HTMLElement} */ (event.target);
    if (target === dialog) return close(); // click on the backdrop
    const option = target.closest("[data-slug]");
    if (option) return choose(/** @type {HTMLElement} */ (option).dataset.slug || "");
    const chip = /** @type {HTMLElement | null} */ (target.closest("[data-category]"));
    if (chip) {
      state.category = chip.dataset.category || null;
      state.activeIndex = 0;
      find(".hp-chips").innerHTML = renderChips({ taxonomy: state.data?.taxonomy || [], category: state.category });
      /** @type {HTMLElement} */ (find(`.hp-chip[data-category="${CSS.escape(chip.dataset.category || "")}"]`)).focus();
      return paint();
    }
    const action = /** @type {HTMLElement | null} */ (target.closest("[data-action]"))?.dataset.action;
    if (action === "close") close();
    if (action === "create") void create();
    if (action === "retry") { find(".hp-input").focus(); void load(); }
    if (action === "clear") {
      state.query = "";
      state.category = null;
      frame();
      find(".hp-input").focus();
      paint();
    }
  });

  // Keys stay inside the panel, so page shortcuts (office movement, window manager) do not react while it is open.
  dialog.addEventListener("keyup", (event) => event.stopPropagation());
  dialog.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") { event.preventDefault(); return close(); }
    if (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey)) return event.preventDefault();
    if (!(/** @type {HTMLElement} */ (event.target)).classList.contains("hp-input")) return undefined;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      state.activeIndex = nextIndex(state.activeIndex, dialog.querySelectorAll(".hp-option").length, event.key);
      return markActive();
    }
    if (event.key === "Enter") {
      event.preventDefault();
      const current = /** @type {HTMLElement | null} */ (dialog.querySelector(`#hp-opt-${state.activeIndex}`));
      if (current) choose(current.dataset.slug || "");
      else if (dialog.querySelector('[data-action="create"]')) void create();
    }
    return undefined;
  });

  // A canvas pane takes no focus, so a click on it leaves the focus on the body: remember where the click was.
  let lastPointer = /** @type {any} */ (null);
  doc.addEventListener("pointerdown", (event) => { lastPointer = event.target; }, true);
  doc.addEventListener("keydown", (event) => {
    const focused = doc.activeElement;
    const target = focused === doc.body && lastPointer?.closest?.(NO_SHORTCUT_SELECTOR) ? lastPointer : focused;
    if (event.defaultPrevented || dialog.open || shortcutAction(event, target) !== "open") return;
    // A page with its own Ctrl+K picker (the launcher) keeps that key; "/" and the button still open this one.
    if (select.dataset.projectPickerCtrlk === "off" && event.key.toLowerCase() === "k") return;
    event.preventDefault();
    open();
  });
  trigger.addEventListener("click", open);

  select.before(trigger);
  doc.body.append(dialog);
  select.hidden = true;
  select.style.display = "none";
  select.dataset.projectPickerReady = "1";
  for (const type of ["change", "harness:project-sync"]) select.addEventListener(type, refreshTrigger);
  new MutationObserver(refreshTrigger).observe(select, { childList: true, subtree: true });
  selection.subscribe(refreshTrigger);
  refreshTrigger();
  return { open, trigger };
}
