// @ts-check
// EP-22 side menu: turns <header data-app-header data-app-shell> into the side bar. The page keeps its markup; the
// slots move into the menu ("left" with the project, "right" under "Nesta tela"), so ids and handlers survive.
// A page without the attribute keeps the header of app-header.js, which is also the fallback if this module fails.
import { shellMode, shellView, readCollapsed, writeCollapsed, isWideScreen, isCollapsed } from "./app-shell-model.js";
import { renderShell, renderToggleIcon, renderEngineDots } from "./app-shell-view.js";
import { createOverlay } from "./app-shell-overlay.js";
import { mountNavigatingSelect } from "./app-shell-project.js";
import { mountPresenceStrip } from "../modules/presence-strip.js";

function safeStorage() {
  try { return window.localStorage; } catch { return null; }
}

/** Puts the engine strip in the foot (the page's own one, or a new one) and mirrors it as dots in the top bar. */
function mountEngines(header, foot, dots) {
  let strip = /** @type {HTMLElement | null} */ (header.querySelector("#presenceStrip"));
  const own = !strip;
  if (!strip) {
    strip = header.ownerDocument.createElement("span");
    strip.className = "presence-strip";
  }
  foot.append(strip);
  const mirror = () => {
    const engines = [...strip.querySelectorAll(".pres-item")].map((el) => ({
      state: /pres-item--(\w+)/.exec(el.className)?.[1] || "unknown",
      title: el.getAttribute("title") || "",
    }));
    const { dots: html, label } = renderEngineDots(engines);
    dots.innerHTML = html;
    dots.title = label;
    dots.setAttribute("aria-label", label);
  };
  new MutationObserver(mirror).observe(strip, { childList: true });
  if (own) mountPresenceStrip(strip); // Home mounts its own strip (boot.js)
  mirror();
}

/** @param {HTMLElement | null} header */
export function mountAppShell(header) {
  if (!header || header.dataset.appHeaderReady) return null;
  const doc = header.ownerDocument;
  const left = /** @type {HTMLElement | null} */ (header.querySelector('[data-slot="left"]'));
  const right = /** @type {HTMLElement | null} */ (header.querySelector('[data-slot="right"]'));
  header.insertAdjacentHTML("beforeend", renderShell({ current: header.dataset.current || "", hasActions: Boolean(right) }));
  header.classList.add("app-shell");
  header.dataset.appHeaderReady = "1";
  const find = (/** @type {string} */ selector) => /** @type {HTMLElement} */ (header.querySelector(selector));
  const panel = find(".sb-panel");
  const bar = find(".sb-bar");
  const opener = find(".sb-open");
  const collapse = find(".sb-collapse");

  // One node for the project button: it lives in the top bar on phones and in the menu everywhere else.
  const project = doc.createElement("div");
  project.className = "sb-project-body";
  if (left) project.append(left);
  if (!project.querySelector("select[data-project-picker]")) {
    mountNavigatingSelect(project, { ctrlK: !header.hasAttribute("data-own-ctrlk") });
  }
  if (right) find(".sb-screen").append(right);
  // "Conversar" is the main action: first item of the menu, above the panels, not under "Nesta tela".
  const primary = /** @type {HTMLElement | null} */ (right?.querySelector("[data-shell-primary]"));
  if (primary) {
    const top = doc.createElement("div");
    top.className = "sb-screen sb-primary";
    const slot = doc.createElement("div");
    slot.dataset.slot = "right";
    slot.append(primary);
    top.append(slot);
    find(".sb-scroll").prepend(top);
  }
  mountEngines(header, find(".sb-foot"), find(".sb-dots"));

  if (primary) {
    const talk = find(".sb-talk");
    talk.hidden = false;
    talk.addEventListener("click", () => primary.click());
  }
  // In the rail only the icons show, so the tooltip names the item; with labels it describes it, as in the header.
  const links = [...panel.querySelectorAll(".app-nav-item")].map((link) => ({
    link, about: link.getAttribute("title") || "", name: link.querySelector("span")?.textContent || "",
  }));

  let collapsed = readCollapsed(safeStorage());
  let mode = shellMode({ width: window.innerWidth, height: window.innerHeight });
  let wide = isWideScreen(window.location);
  let wideOpen = false;
  const overlay = createOverlay({ root: header, panel, bar, veil: find(".sb-veil"), onChange: () => paint() });

  function paint() {
    const view = shellView({ mode, collapsed: isCollapsed({ collapsed, wide, wideOpen }), open: overlay.isOpen() });
    doc.documentElement.dataset.shell = view.layout;
    header.dataset.mode = mode;
    header.dataset.open = String(view.open);
    header.classList.toggle("is-rail", view.rail);
    for (const { link, about, name } of links) link.setAttribute("title", view.rail ? name : about);
    collapse.innerHTML = renderToggleIcon(view.toggle);
    collapse.setAttribute("aria-label", view.toggle.label);
    collapse.setAttribute("aria-expanded", String(view.toggle.expanded));
    collapse.title = view.toggle.label;
    opener.setAttribute("aria-expanded", String(view.open));
    const home = view.layout === "bar" && !view.open ? find(".sb-bar-project") : find(".sb-project");
    if (project.parentElement !== home) home.append(project);
  }

  opener.addEventListener("click", () => overlay.show(opener));
  collapse.addEventListener("click", () => {
    if (overlay.isOpen()) return overlay.hide();
    if (mode !== "desktop") return overlay.show(collapse);
    if (wide) wideOpen = !wideOpen;
    else {
      collapsed = !collapsed;
      writeCollapsed(safeStorage(), collapsed);
    }
    return paint();
  });
  // Choosing a project closes the menu, so the page (and its unsaved-changes dialog) is in sight.
  header.addEventListener("change", (event) => {
    if (/** @type {Element} */ (event.target).matches?.("select[data-project-picker]")) overlay.hide();
  });
  window.addEventListener("resize", () => {
    const next = shellMode({ width: window.innerWidth, height: window.innerHeight });
    if (next === mode) return;
    overlay.hide({ restoreFocus: false });
    mode = next;
    paint();
  });
  const onRoute = () => {
    const next = isWideScreen(window.location);
    if (next === wide) return;
    wide = next;
    wideOpen = false;
    paint();
  };
  window.addEventListener("harness:route", onRoute);
  window.addEventListener("hashchange", onRoute);
  paint();
  return { overlay, paint };
}
