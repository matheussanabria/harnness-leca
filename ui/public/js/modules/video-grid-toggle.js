// @ts-check
// "Grade" button of the video player bar: shows the layout grid in the preview and makes the Inspector X/Y fields snap to it.
import { GRID, snapField } from "./video-grid-model.js";

const KEY = "harness.videoGrid";
let on = false;
try { on = globalThis.localStorage?.getItem(KEY) === "1"; } catch { /* no storage: grid starts off */ }

export const isGridOn = () => on;

/** Offsets typed in the Inspector land on the baseline while the grid is on. @param {string} value */
export const snapOffset = (value) => (on ? snapField(value) : value);

/** Draws the button state and sends the grid to the iframe. */
export function paintGrid() {
  const button = document.querySelector('[data-motion="grid"]');
  if (button) {
    /** @type {HTMLElement} */ (button).hidden = document.getElementById("atelierVideoScenes") === null || !document.querySelector('[data-motion="scenes"]:not([hidden])');
    button.setAttribute("aria-pressed", String(on));
    button.classList.toggle("active", on);
  }
  /** @type {HTMLIFrameElement | null} */ (document.getElementById("atelierIframe"))?.contentWindow?.postMessage({ type: "HARNESS_PROTO_GRID", on, grid: GRID }, "*");
}

export function toggleGrid() {
  on = !on;
  try { globalThis.localStorage?.setItem(KEY, on ? "1" : "0"); } catch { /* ignored */ }
  paintGrid();
}
