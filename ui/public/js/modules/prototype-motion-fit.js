// @ts-check
// Fits a timeline screen with a fixed stage size (for example 1080x1920 video) inside the Atelier preview: the iframe
// keeps the real stage size and is scaled down, so no part of the frame is cut off and no scrollbar shows.

/** @typedef {{ w: number, h: number }} Size */

/** Scale that shows the whole stage in the area; never enlarges. @param {Size} stage @param {Size} area */
export function fitScale(stage, area) {
  if (!(stage.w > 0 && stage.h > 0 && area.w > 0 && area.h > 0)) return 1;
  return Math.min(1, area.w / stage.w, area.h / stage.h);
}

/** @type {Size | null} */
let stage = null;
/** @type {ResizeObserver | null} */
let observer = null;
/** @type {Element | null} */
let watched = null;

function apply() {
  const box = document.getElementById("atelierFrameContainer");
  const frame = /** @type {HTMLIFrameElement | null} */ (document.getElementById("atelierIframe"));
  const wrap = box?.parentElement;
  if (!box || !frame || !wrap) return;
  if (!stage) {
    if (box.dataset.fitted !== "1") return;
    delete box.dataset.fitted;
    const active = /** @type {HTMLElement | null} */ (document.querySelector(".btn-viewport.active"));
    box.style.width = `${active?.dataset.w || 1280}px`;
    box.style.height = box.style.flexShrink = "";
    frame.style.width = frame.style.height = frame.style.transform = frame.style.transformOrigin = "";
    return;
  }
  const css = getComputedStyle(wrap);
  const area = {
    w: wrap.clientWidth - parseFloat(css.paddingLeft || "0") - parseFloat(css.paddingRight || "0"),
    h: wrap.clientHeight - parseFloat(css.paddingTop || "0") - parseFloat(css.paddingBottom || "0"),
  };
  if (!(area.w > 0 && area.h > 0)) return;
  const scale = fitScale(stage, area);
  box.dataset.fitted = "1";
  box.style.width = `${Math.floor(stage.w * scale)}px`;
  box.style.height = `${Math.floor(stage.h * scale)}px`;
  box.style.flexShrink = "0";
  frame.style.width = `${stage.w}px`;
  frame.style.height = `${stage.h}px`;
  frame.style.flexShrink = "0";
  frame.style.transformOrigin = "top left";
  frame.style.transform = `scale(${scale})`;
}

/** Sets (or clears, with null) the stage size of the screen in the preview. @param {Size | null} size */
export function fitMotionFrame(size) {
  if (typeof document === "undefined" || typeof document.getElementById !== "function") return;
  stage = size;
  const wrap = document.getElementById("atelierFrameContainer")?.parentElement || null;
  if (wrap && wrap !== watched && typeof ResizeObserver === "function") {
    observer?.disconnect();
    observer = new ResizeObserver(() => apply());
    observer.observe(wrap);
    watched = wrap;
  }
  apply();
}
