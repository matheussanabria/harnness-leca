// @ts-check
// Where each thing of a video is edited: Cenas edits the content (text, narration, duration, background, transition);
// the Inspector edits the shape (position, size, color, rotation). This is the Inspector side of that rule.

/** @returns {boolean} true while the Atelier shows the video screen (its Cenas button is on the bar) */
const onVideo = () => !!document.querySelector('[data-motion="scenes"]:not([hidden])');

/** @returns {string} the note on top of the Inspector properties, empty outside the video screen */
export function videoScenesHint() {
  if (!onVideo()) return "";
  return `<div class="pp-hint"><i class="fa-solid fa-clapperboard"></i><span>Aqui: posição, tamanho e cor. Texto, narração, duração e transição ficam em Cenas.</span>
    <button type="button" class="btn-proto-vp" data-px-act="open-scenes"><i class="fa-solid fa-pen-to-square"></i> Abrir Cenas</button></div>`;
}

/** Opens the Cenas panel when it is closed. */
export function openScenes() {
  const button = /** @type {HTMLElement | null} */ (document.querySelector('[data-motion="scenes"]'));
  if (button && button.getAttribute("aria-pressed") !== "true") button.click();
}
