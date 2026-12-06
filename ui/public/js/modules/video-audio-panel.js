// @ts-check
// Audio panel of the video Atelier (EP-30.26, phase D): the Áudio button of the motion bar opens the tracks of the video under
// the preview. The person sets the volume of voice, effects and music, mutes the voice of a scene, adds, moves and removes
// effects, picks the music and hears the mix the export will encode. Rules live on the server.
import { ctx, host } from "./prototype-atelier-ctx.js";
import { showToast } from "../shared/dom.js";
import { refreshHistorySoon } from "./prototype-history-panel.js";
import { loadAudio, saveAudio, saveSfx, listenMix } from "./video-audio-api.js";
import { audioHtml } from "./video-audio-view.js";

const HOST_ID = "atelierVideoAudio";
const m = { open: false, data: /** @type {any} */ (null), error: "", cue: /** @type {{ scene: string, index: number } | null} */ (null), draft: { scene: "", time: 0 }, listening: false, mix: /** @type {any} */ (null), url: "", installed: false };

const hostEl = () => document.getElementById(HOST_ID);
const where = () => ({ slug: ctx.slug, protoId: ctx.protoId });
const q = (/** @type {string} */ selector) => /** @type {HTMLInputElement | null} */ (hostEl()?.querySelector(selector) || null);

/** The Áudio button only makes sense on the video screen. */
export function setAudioAvailable() {
  const button = document.querySelector('[data-motion="audio"]');
  if (button) /** @type {HTMLElement} */ (button).hidden = ctx.screen !== "video";
  button?.setAttribute("aria-pressed", String(m.open));
  button?.classList.toggle("active", m.open);
}

/** Repaints the panel and gives the focus back to the control that had it; the player keeps playing. */
function paint() {
  const el = hostEl();
  if (!el) return;
  el.hidden = !m.open;
  setAudioAvailable();
  if (!m.open) return;
  const focused = document.activeElement && el.contains(document.activeElement) ? /** @type {HTMLElement} */ (document.activeElement) : null;
  const keep = focused ? ["data-va-mute", "data-va-cue", "data-va-act", "data-va-gain", "data-va-music", "data-va-sound", "data-va-scene", "data-va-time"].map((a) => [a, focused.getAttribute(a)]).find(([, v]) => v !== null) : null;
  const player = /** @type {HTMLAudioElement | null} */ (el.querySelector("[data-va-player]"));
  const playing = player && !player.hidden && !player.paused ? { time: player.currentTime } : null;
  el.innerHTML = audioHtml({ ...m, data: m.data && { ...m.data, cue: m.cue } });
  const fresh = /** @type {HTMLAudioElement | null} */ (el.querySelector("[data-va-player]"));
  if (fresh && m.url) { fresh.src = m.url; fresh.hidden = false; if (playing) { fresh.currentTime = playing.time; void fresh.play().catch(() => {}); } }
  if (keep) /** @type {HTMLElement | null} */ (el.querySelector(`[${keep[0]}="${keep[1]}"]`))?.focus();
}

async function load() {
  const res = await loadAudio(where());
  if (!res.ok) { m.data = null; m.error = res.code === "no_video" ? res.error : `Não foi possível carregar o áudio: ${res.error}`; }
  else {
    m.data = res;
    m.error = "";
    if (!m.draft.scene || !res.scenes.some((/** @type {any} */ s) => s.id === m.draft.scene)) m.draft.scene = res.scenes[0]?.id || "";
    if (m.cue && !res.scenes.find((/** @type {any} */ s) => s.id === m.cue?.scene)?.sfx[m.cue.index]) m.cue = null;
  }
  paint();
}

/** @param {Record<string, unknown>} settings @param {string} done */
async function save(settings, done) {
  const res = await saveAudio(where(), settings);
  if (!res.ok) { m.error = res.error; paint(); return false; }
  m.data = res;
  m.error = "";
  m.mix = null;
  paint();
  showToast(done);
  return true;
}

/** @param {string} sceneId @param {(list: { name: string, at: number | string }[]) => { name: string, at: number | string }[]} change */
async function changeSfx(sceneId, change) {
  const scene = m.data.scenes.find((/** @type {any} */ s) => s.id === sceneId);
  const list = change(scene.sfx.map((/** @type {any} */ c) => ({ name: c.name, at: c.at })));
  const res = await saveSfx(where(), sceneId, m.data.rev, list);
  if (!res.ok) {
    m.error = res.status === 409 ? "O vídeo mudou em outro lugar. Recarreguei o áudio; confira e tente de novo." : res.error;
    return res.status === 409 ? load() : paint();
  }
  m.mix = null;
  await load();
  host.reload();
  refreshHistorySoon();
  showToast("Efeitos salvos. O preview foi atualizado.");
}

/** @param {string} sceneId @param {number} ms ms from the start of the scene */
const addCue = (sceneId, ms) => changeSfx(sceneId, (list) => [...list, { name: q("[data-va-sound]")?.value || "pop", at: Math.max(0, Math.round(ms / 50) * 50) }]);

async function listen() {
  if (m.listening) return;
  m.listening = true;
  m.error = "";
  paint();
  const res = await listenMix(where());
  m.listening = false;
  if (!res.ok) { m.error = /** @type {any} */ (res).error; return paint(); }
  if (m.url) URL.revokeObjectURL(m.url);
  m.url = URL.createObjectURL(res.blob);
  m.mix = res.mix;
  paint();
  void hostEl()?.querySelector("audio")?.play().catch(() => {});
}

/** @param {HTMLElement} target */
function onLane(target, /** @type {MouseEvent} */ e) {
  const lane = target.closest("[data-va-sfxlane]");
  if (!lane || target !== lane) return false;
  const box = lane.getBoundingClientRect();
  const ms = ((e.clientX - box.left) / box.width) * m.data.totalMs;
  const scene = m.data.scenes.find((/** @type {any} */ s) => ms >= s.start && ms < s.start + s.dur) || m.data.scenes[m.data.scenes.length - 1];
  void addCue(scene.id, ms - scene.start);
  return true;
}

/** @param {MouseEvent} e */
function onClick(e) {
  const target = /** @type {HTMLElement} */ (e.target);
  if (!m.open || !m.data || !hostEl()?.contains(target)) return;
  const mute = /** @type {HTMLElement | null} */ (target.closest("[data-va-mute]"));
  if (mute) {
    const id = mute.dataset.vaMute || "";
    const muted = new Set(m.data.settings.muted);
    if (muted.has(id)) muted.delete(id); else muted.add(id);
    return void save({ muted: [...muted] }, muted.has(id) ? "Voz da cena silenciada." : "Voz da cena reativada.");
  }
  const cue = /** @type {HTMLElement | null} */ (target.closest("[data-va-cue]"));
  if (cue) { const [scene, index] = (cue.dataset.vaCue || ":").split(/:(?=[^:]*$)/); m.cue = { scene, index: Number(index) }; m.error = ""; return paint(); }
  if (onLane(target, e)) return;
  const act = target.closest("[data-va-act]")?.getAttribute("data-va-act");
  const scene = m.cue ? m.cue.scene : q("[data-va-scene]")?.value || m.draft.scene;
  const time = Number(q("[data-va-time]")?.value || 0);
  if (act === "listen") void listen();
  else if (act === "deselect") { m.cue = null; m.error = ""; paint(); }
  else if (act === "add") void addCue(scene, time);
  else if (act === "remove" && m.cue) { const at = m.cue.index; m.cue = null; void changeSfx(scene, (list) => list.filter((_, i) => i !== at)); }
  else if (act === "apply" && m.cue) {
    const at = m.cue.index;
    const sound = q("[data-va-sound]")?.value || "pop";
    const shown = m.data.scenes.find((/** @type {any} */ s) => s.id === scene).sfx[at].t; // an anchored effect keeps its anchor until the person types another time
    void changeSfx(scene, (list) => list.map((c, i) => (i === at ? { name: sound, at: typeof c.at === "string" && time === shown ? c.at : Math.max(0, Math.round(time)) } : c)));
  }
}

/** @param {Event} e */
function onInput(e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  const key = el && el.dataset && el.dataset.vaGain;
  const out = key && hostEl()?.querySelector(`[data-va-out="${key}"]`);
  if (out) out.textContent = `${el.value} dB`;
}

/** @param {Event} e */
function onChange(e) {
  const el = /** @type {HTMLInputElement} */ (e.target);
  if (!m.open || !m.data || !hostEl()?.contains(el) || !el.dataset) return;
  if (el.dataset.vaGain) {
    const value = Number(el.value);
    return void save(el.dataset.vaGain === "duck" ? { duck: value } : { gains: { [el.dataset.vaGain]: value } }, "Volume salvo. Vale para a exportação.");
  }
  if (el.dataset.vaMusic) {
    const file = q('[data-va-music="file"]')?.value || "";
    const licence = q('[data-va-music="licence"]')?.value || "";
    if (!file) return void save({ music: null }, "Música removida.");
    if (!licence) { m.data.settings.music = { file, licence: "" }; m.error = "Escolha a licença da música. Sem licença declarada ela não entra no vídeo."; return paint(); }
    return void save({ music: { file, licence } }, "Música salva. Vale para a exportação.");
  }
}

/** @param {KeyboardEvent} e Delete removes the selected effect */
function onKey(e) {
  if (e.key !== "Delete" || !m.open || !m.cue || !hostEl()?.contains(/** @type {Node} */ (e.target)) || /** @type {HTMLElement} */ (e.target).tagName === "INPUT") return;
  const { scene, index } = m.cue;
  m.cue = null;
  void changeSfx(scene, (list) => list.filter((_, i) => i !== index));
}

/** Opens or closes the panel; reads the tracks again each time it opens. */
export function toggleAudio() {
  m.open = !m.open;
  if (!m.open) { hostEl()?.querySelector("audio")?.pause(); return paint(); }
  m.error = "";
  paint();
  void load();
}

/** Repaints after every render of the Atelier view; installs the listeners once. */
export function setupAudioPanel() {
  m.open = false;
  m.data = null;
  m.cue = null;
  paint();
  if (m.installed) return;
  m.installed = true;
  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  document.addEventListener("keydown", onKey);
}
