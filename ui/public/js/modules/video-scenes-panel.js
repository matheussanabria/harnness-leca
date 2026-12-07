// @ts-check
// Scene editor of the video Atelier (EP-30.22, phase A): the Cenas button of the motion bar opens a panel under the
// preview. The person edits text, duration, background, transition and order without asking the agent; the preview
// reloads from the saved video and each save is one version of the prototype. State rules live on the server.
import { pctToPx, pctLabel } from "./video-offset.js";
import { ctx, host } from "./prototype-atelier-ctx.js";
import { showToast } from "../shared/dom.js";
import { refreshHistorySoon } from "./prototype-history-panel.js";
import { loadScenes, editScene, narrationStatus, startNarration } from "./video-scenes-api.js";
import { panelHtml } from "./video-scenes-view.js";
import { componentClick, componentChange } from "./video-scenes-components.js";

const HOST_ID = "atelierVideoScenes";
const POLL_MS = 1500;
const m = { open: false, data: /** @type {any} */ (null), selected: "", block: -1, component: "", error: "", saving: false, narration: /** @type {any} */ (null), timer: 0, installed: false };

const hostEl = () => document.getElementById(HOST_ID);
const where = () => ({ slug: ctx.slug, protoId: ctx.protoId });
const field = (/** @type {string} */ name, /** @type {number} */ index = -1) => /** @type {HTMLInputElement | null} */ (hostEl()?.querySelector(index < 0 ? `[data-vs-field="${name}"]` : `[data-vs-field="${name}"][data-vs-index="${index}"]`) || null);

/** The Cenas button only makes sense on the video screen. */
export function setScenesAvailable() {
  const button = document.querySelector('[data-motion="scenes"]');
  if (button) /** @type {HTMLElement} */ (button).hidden = ctx.screen !== "video";
  button?.setAttribute("aria-pressed", String(m.open));
  button?.classList.toggle("active", m.open);
}

/** Repaints the panel and gives the focus back to the control that had it. */
function paint() {
  const el = hostEl();
  if (!el) return;
  el.hidden = !m.open;
  setScenesAvailable();
  if (!m.open) return;
  const focused = document.activeElement && el.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : null;
  const keep = focused ? ["data-vs-scene", "data-vs-act", "data-vs-field"].map((a) => [a, focused.getAttribute(a)]).find(([, v]) => v) : null;
  const index = focused?.getAttribute("data-vs-index");
  el.innerHTML = panelHtml(m);
  if (keep) /** @type {HTMLElement | null} */ (el.querySelector(`[${keep[0]}="${keep[1]}"]${index ? `[data-vs-index="${index}"]` : ""}`))?.focus();
}

async function load() {
  const res = await loadScenes(where());
  if (!res.ok) { m.data = null; m.error = res.code === "edit_unsupported" || res.code === "no_video" ? res.error : `Não foi possível carregar as cenas: ${res.error}`; }
  else { m.data = res; m.error = ""; if (!res.scenes.some((/** @type {any} */ s) => s.id === m.selected)) m.selected = res.scenes[0]?.id || ""; }
  const n = await narrationStatus(where());
  m.narration = n.ok ? n.narration : null;
  paint();
  scheduleNarration();
}

function scheduleNarration() {
  clearTimeout(m.timer);
  if (!m.open || !m.narration?.running) return;
  m.timer = window.setTimeout(async () => {
    const n = await narrationStatus(where());
    if (n.ok) m.narration = n.narration;
    paint();
    scheduleNarration();
  }, POLL_MS);
}

/** @returns {Record<string, unknown>} only what the person changed in the form, in the fields of the API */
function changesOfForm() {
  const scene = m.data.scenes.find((/** @type {any} */ s) => s.id === m.selected);
  /** @type {Record<string, unknown>} */
  const changes = {};
  const narration = field("narration")?.value ?? scene.narration;
  if (narration.trim() !== scene.narration) changes.narration = narration;
  const texts = scene.screen.map((/** @type {any} */ t, /** @type {number} */ k) => field("screen", k)?.value ?? t.text);
  if (texts.some((/** @type {string} */ t, /** @type {number} */ k) => t.trim() !== scene.screen[k].text)) changes.screen = texts;
  const dur = Math.round(Number(String(field("dur")?.value).replace(",", ".")) * 1000);
  if (dur !== scene.dur) changes.dur = dur;
  for (const key of ["background", "transition_in"]) if (field(key) && field(key)?.value !== scene[key]) changes[key] = field(key)?.value;
  return changes;
}

/** @param {Record<string, unknown>} changes @param {string} done */
async function save(changes, done) {
  if (m.saving) return;
  if (!Object.keys(changes).length) { m.error = "Nada mudou nesta cena."; return paint(); }
  m.saving = true;
  const res = await editScene(where(), m.selected, m.data.rev, changes);
  m.saving = false;
  if (!res.ok) {
    m.error = res.status === 409 ? "O vídeo mudou em outro lugar. Recarreguei as cenas; confira e salve de novo." : res.error;
    if (res.status === 409) return load();
    return paint();
  }
  m.data = res;
  m.error = "";
  const n = await narrationStatus(where());
  m.narration = n.ok ? n.narration : m.narration;
  paint();
  host.reload();
  refreshHistorySoon();
  showToast(done);
}

async function narrate() {
  const res = await startNarration(where());
  if (!res.ok) { m.error = res.error; return paint(); }
  m.narration = res.narration;
  m.error = "";
  paint();
  scheduleNarration();
}

/** What the component actions need from the panel. */
const ports = () => ({ m, root: hostEl(), where, save, reload: load, paint });

/** Saves the adjustment of the selected element: one field changes, the others stay; "reset" restores the template layout. @param {string} key @param {string} [value] */
function adjustBlock(key, value) {
  const scene = m.data.scenes.find((/** @type {any} */ s) => s.id === m.selected);
  const block = scene && scene.blocks.find((/** @type {any} */ b) => b.index === m.block);
  if (!block) return Promise.resolve();
  if (key === "reset") return save({ adjust: { block: m.block, set: null } }, "Layout original restaurado.");
  const set = { ...block.adjust };
  const empty = value === "" || value === undefined || (key === "dy" && Number(value) === 0) || (key === "scale" && Number(value) === 100) || (key === "align" && set.align === value);
  if (empty) delete set[key]; else set[key] = key === "scale" ? Number(value) / 100 : key === "dy" ? pctToPx(Number(value)) : value;
  return save({ adjust: { block: m.block, set } }, "Ajuste salvo.");
}

/** @param {MouseEvent} e */
function onClick(e) {
  const target = /** @type {HTMLElement} */ (e.target);
  if (!hostEl()?.contains(target) || !m.data) return;
  const row = /** @type {HTMLElement | null} */ (target.closest("[data-vs-scene]"));
  if (row) { m.selected = row.dataset.vsScene || ""; m.block = -1; m.error = ""; return paint(); }
  if (componentClick(target, ports())) return;
  const pick = /** @type {HTMLElement | null} */ (target.closest("[data-vs-block]"));
  if (pick) { m.block = Number(pick.dataset.vsBlock); m.error = ""; return paint(); }
  const adj = /** @type {HTMLElement | null} */ (target.closest("button[data-vs-adj]"));
  if (adj) return void adjustBlock(adj.dataset.vsAdj || "", adj.dataset.value);
  const act = target.closest("[data-vs-act]")?.getAttribute("data-vs-act");
  const at = m.data.scenes.findIndex((/** @type {any} */ s) => s.id === m.selected);
  if (act === "up" || act === "down") void save({ moveTo: at + (act === "up" ? -1 : 1) }, "Cena movida.");
  else if (act === "narrate") void narrate();
}

/** @param {Event} e */
function onSubmit(e) {
  e.preventDefault();
  if (!m.data || !hostEl()?.contains(/** @type {Node} */ (e.target))) return;
  void save(changesOfForm(), "Cena salva. O preview foi atualizado.");
}

/** @param {Event} e */
function onChange(e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (hostEl()?.contains(el) && componentChange(el, ports())) return;
  if (!hostEl()?.contains(el) || !el.dataset || !["dy", "scale", "font"].includes(el.dataset.vsAdj || "")) return;
  void adjustBlock(el.dataset.vsAdj || "", el.value);
}

/** Clicking an element in the preview selects its block here (pid s<scene>b<block>). @param {MessageEvent} e */
function onPreviewSelect(e) {
  const pid = e.data && e.data.type === "HARNESS_PROTO_SELECT" ? String(e.data.pid || "") : "";
  const at = /^s(d+)b(d+)/.exec(pid);
  if (!at || !m.open || !m.data) return;
  const scene = m.data.scenes[Number(at[1])];
  if (!scene) return;
  m.selected = scene.id;
  m.block = Number(at[2]);
  paint();
}

/** @param {Event} e */
function onInput(e) {
  const el = /** @type {HTMLTextAreaElement} */ (e.target);
  const shown = el?.dataset?.vsAdj && hostEl()?.querySelector(`[data-vs-out="${el.dataset.vsAdj}"]`);
  if (shown) shown.textContent = el.dataset.vsAdj === "dy" ? pctLabel(Number(el.value)) : `${el.value}%`;
  if (el?.dataset?.vsField !== "narration") return;
  const words = el.value.split(/\s+/).filter(Boolean).length;
  const out = hostEl()?.querySelector("[data-vs-words]");
  if (out) out.textContent = `${words} palavras`;
}

/** Opens or closes the panel; reads the scenes again each time it opens. */
export function toggleScenes() {
  m.open = !m.open;
  if (!m.open) { clearTimeout(m.timer); return paint(); }
  m.error = "";
  paint();
  void load();
}

/** Repaints after every render of the Atelier view; installs the listeners once. */
export function setupScenesPanel() {
  m.open = false;
  m.data = null;
  paint();
  if (m.installed) return;
  m.installed = true;
  document.addEventListener("click", onClick);
  document.addEventListener("submit", onSubmit);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  window.addEventListener("message", onPreviewSelect);
}
