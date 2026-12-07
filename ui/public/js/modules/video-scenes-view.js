// @ts-check
// HTML of the scene editor panel (EP-30.22, approved prototype docs/features/video-atelie/prototipo.html). Pure functions.
import { narrationLabel } from "./prototype-motion-export-audio.js";
import { adjustHtml } from "./video-scenes-adjust-view.js";
import { componentsHtml } from "./video-scenes-components-view.js";

const esc = (/** @type {unknown} */ v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] || c);
const seconds = (/** @type {number} */ ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
const ROLE = { focal: "destaque", secondary: "apoio", label: "rótulo" };
const TRANSITION = { cut: "Corte", "whip-pan": "Varredura", scroll: "Rolagem", "punch-zoom": "Zoom de impacto", "flash-cut": "Flash" };

/** @param {any} scene @param {number} total @param {boolean} selected */
function rowHtml(scene, total, selected) {
  return `<li><button type="button" class="vs__row${selected ? " is-sel" : ""}" data-vs-scene="${esc(scene.id)}" aria-pressed="${selected}">
      <span class="vs__num">${scene.index + 1}</span><span class="vs__row-text">${esc(scene.narration)}</span><small>${seconds(scene.dur)}</small></button></li>`;
}

/** @param {string[]} list @param {string} current @param {(v: string) => string} label */
const options = (list, current, label) => list.map((v) => `<option value="${esc(v)}" ${v === current ? "selected" : ""}>${esc(label(v))}</option>`).join("");

/** @param {any} scene @param {any} opts the choices of the server @param {number} total */
function formHtml(scene, opts, total) {
  const screens = scene.screen.map((/** @type {any} */ t, /** @type {number} */ k) => `<label class="vs__field"><span>Texto na tela ${k + 1} <small>(${ROLE[/** @type {keyof typeof ROLE} */ (t.role)] || "apoio"})</small></span>
      <input type="text" data-vs-field="screen" data-vs-index="${k}" value="${esc(t.text)}" maxlength="80" /></label>`).join("");
  return `<form class="vs__form" data-vs-form aria-label="Editar a cena ${scene.index + 1}">
    <h3><i class="fa-solid fa-pen-to-square"></i> Cena ${scene.index + 1} de ${total} <small>${esc(scene.id)}</small></h3>
    <p class="vs__hint"><i class="fa-solid fa-sliders"></i> Aqui: texto, narração, duração, fundo e transição. Posição, tamanho e cor: selecione o elemento no preview e use o Inspetor.</p>
    <label class="vs__field"><span>Narração <small data-vs-words>${scene.words} palavras</small></span>
      <textarea data-vs-field="narration" rows="3">${esc(scene.narration)}</textarea></label>
    ${screens}
    <div class="vs__grid">
      <label class="vs__field"><span>Duração (s)</span><input type="number" data-vs-field="dur" min="${opts.minDur / 1000}" max="${opts.maxDur / 1000}" step="0.1" value="${scene.dur / 1000}" /></label>
      <label class="vs__field"><span>Fundo</span><select data-vs-field="background">${options(opts.backgrounds, scene.background, (v) => v)}</select></label>
      <label class="vs__field"><span>Transição de entrada</span><select data-vs-field="transition_in">${options(opts.transitions, scene.transition_in, (v) => TRANSITION[/** @type {keyof typeof TRANSITION} */ (v)] || v)}</select></label>
    </div>
    <div class="vs__actions">
      <button type="submit" class="btn-proto-vp" data-vs-act="save"><i class="fa-solid fa-floppy-disk"></i> Salvar cena</button>
      <button type="button" class="btn-proto-vp" data-vs-act="up" ${scene.index === 0 ? "disabled" : ""} aria-label="Mover a cena para cima"><i class="fa-solid fa-arrow-up"></i></button>
      <button type="button" class="btn-proto-vp" data-vs-act="down" ${scene.index === total - 1 ? "disabled" : ""} aria-label="Mover a cena para baixo"><i class="fa-solid fa-arrow-down"></i></button>
    </div>
  </form>`;
}

/** @param {any} n narration status @returns {string} */
function narrationHtml(n) {
  if (!n || !n.available) return "";
  const label = narrationLabel(n);
  const action = n.running ? "" : n.approved
    ? `<button type="button" class="btn-proto-vp" data-vs-act="narrate"><i class="fa-solid fa-microphone"></i> ${n.state === "none" ? "Gerar narração" : "Narrar o que mudou"}</button>`
    : "";
  return `<div class="vs__narration" aria-live="polite"><i class="fa-solid ${label.icon}"></i> ${esc(label.text)} ${action}</div>`;
}

/**
 * @param {{ data: any, selected: string, block: number, component: string, error: string, saving: boolean, narration: any }} m
 * @returns {string} the inside of the panel
 */
export function panelHtml(m) {
  if (!m.data) return `<div class="vs__empty"><i class="fa-solid fa-circle-info"></i> ${esc(m.error || "Carregando as cenas...")}</div>`;
  const { scenes, options: opts } = m.data;
  const scene = scenes.find((/** @type {any} */ s) => s.id === m.selected) || scenes[0];
  const alert = m.error ? `<div class="vs__alert" role="alert"><i class="fa-solid fa-triangle-exclamation"></i> ${esc(m.error)}</div>` : "";
  return `<div class="vs__list"><h3><i class="fa-solid fa-film"></i> Cenas <small>${scenes.length} · ${seconds(m.data.totalMs)}</small></h3>
      <ol aria-label="Cenas do vídeo">${scenes.map((/** @type {any} */ s) => rowHtml(s, scenes.length, s.id === scene.id)).join("")}</ol></div>
    <div class="vs__edit">${formHtml(scene, opts, scenes.length)}${adjustHtml(scene, m.block)}${scene.blocks.length ? componentsHtml(scene, m.data.components || [], m.component, scene.blocks.find((/** @type {any} */ b) => b.index === m.block)) : ""}${alert}${narrationHtml(m.narration)}
      <p class="vs__hint">O texto que você muda aqui vale como aprovação. Para voltar atrás, use as versões abaixo do preview.</p></div>`;
}
