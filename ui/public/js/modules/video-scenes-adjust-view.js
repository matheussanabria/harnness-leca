// @ts-check
// HTML of the element adjustment of the scene editor (EP-30.23, approved prototype docs/features/video-ajuste/prototipo.html).
import { pxToPct, pctLabel, DY_LIMIT_PCT } from "./video-offset.js";
const esc = (/** @type {unknown} */ v) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] || c);
const FONT_LABEL = { serif: "Serifada", sans: "Sem serifa", mono: "Mono" };
const ALIGNS = [["start", "fa-align-left", "Início"], ["center", "fa-align-center", "Centro"], ["end", "fa-align-right", "Fim"]];
const TYPE = { headline: "Título", "key-phrase": "Frase-chave", "label-line": "Linha de texto", pill: "Selo", "timer-ring": "Relógio", counter: "Contador", bar: "Barra", "scene-cards": "Cartões", "prompt-card": "Cartão de pedido", "toggle-card": "Cartão de aprovação", "comment-field": "Campo de comentário", "icon-list": "Lista de ícones", "file-window": "Janela de arquivos", "icon-flow": "Fluxo de ícones", "icon-badge": "Selo de ícone" };
const typeName = (/** @type {string} */ t) => /** @type {Record<string, string>} */ (TYPE)[t] || t;

/** @param {any[]} blocks @param {number} selected @returns {string} the list of elements of the scene */
function listHtml(blocks, selected) {
  return `<ul class="vs__blocks" aria-label="Elementos da cena">${blocks.map((b) => `<li><button type="button" class="vs__block${b.index === selected ? " is-sel" : ""}" data-vs-block="${b.index}" aria-pressed="${b.index === selected}">
    <span>${esc(typeName(b.type))}</span><small>${esc(b.text)}</small>${Object.keys(b.adjust).length ? '<i class="fa-solid fa-sliders" title="Ajustado" aria-label="Ajustado"></i>' : ""}</button></li>`).join("")}</ul>`;
}

/** @param {any} b the selected block @returns {string} its controls */
function controlsHtml(b) {
  const a = b.adjust;
  const dy = pxToPct(a.dy || 0); // percentage of the frame height
  const scale = Math.round((a.scale || 1) * 100);
  const fonts = b.fonts.length ? `<label class="vs__field"><span>Fonte</span><select data-vs-adj="font"><option value="">Padrão do estilo</option>${b.fonts.map((/** @type {string} */ f) => `<option value="${f}" ${a.font === f ? "selected" : ""}>${FONT_LABEL[/** @type {keyof typeof FONT_LABEL} */ (f)]}</option>`).join("")}</select></label>` : '<p class="vs__hint">Este elemento tem fonte fixa.</p>';
  return `<div class="vs__adjust" role="group" aria-label="Ajustar ${esc(typeName(b.type))}">
    <div class="vs__field"><span>Alinhamento</span><div class="vs__seg">${ALIGNS.map(([v, icon, label]) => `<button type="button" class="btn-proto-vp${a.align === v ? " active" : ""}" data-vs-adj="align" data-value="${v}" aria-pressed="${a.align === v}" aria-label="${label}"><i class="fa-solid ${icon}"></i></button>`).join("")}</div></div>
    <label class="vs__field"><span>Deslocamento vertical <small data-vs-out="dy">${pctLabel(dy)}</small></span><input type="range" min="-${DY_LIMIT_PCT}" max="${DY_LIMIT_PCT}" step="0.1" value="${dy}" data-vs-adj="dy" /></label>
    <label class="vs__field"><span>Tamanho <small data-vs-out="scale">${scale}%</small></span><input type="range" min="80" max="130" step="1" value="${scale}" data-vs-adj="scale" /></label>
    ${fonts}
    <button type="button" class="btn-proto-vp" data-vs-adj="reset"><i class="fa-solid fa-eraser"></i> Restaurar layout original</button></div>`;
}

/** @param {any} scene @param {number} selected index of the selected block, or -1 @returns {string} */
export function adjustHtml(scene, selected) {
  if (!scene.blocks.length) return '<p class="vs__hint">Esta cena veio de um vídeo antigo e não tem elementos ajustáveis.</p>';
  const block = scene.blocks.find((/** @type {any} */ b) => b.index === selected);
  return `<div class="vs__elements"><h3><i class="fa-solid fa-sliders"></i> Elementos <small>clique no preview ou escolha aqui</small></h3>${listHtml(scene.blocks, selected)}${block ? controlsHtml(block) : ""}</div>`;
}
