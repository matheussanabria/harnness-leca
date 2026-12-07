// @ts-check
// The vertical shift of a block is stored in px of the 1080x1920 frame (contract of video-blocks/adjust.js, -200 to 200);
// the panel shows and edits it as a percentage of the frame height, so it reads the same at any size.

export const FRAME_H = 1920;
export const DY_LIMIT_PX = 200;
export const DY_LIMIT_PCT = 10; // 192 px, inside the stored limit

/** @param {number} px @returns {number} the shift as a percentage of the frame height, one decimal */
export const pxToPct = (px) => Math.round((px / FRAME_H) * 1000) / 10;

/** @param {number} pct @returns {number} the shift in whole px, inside the stored limit */
export function pctToPx(pct) {
  const px = Math.round((pct / 100) * FRAME_H);
  return Math.max(-DY_LIMIT_PX, Math.min(DY_LIMIT_PX, px));
}

/** @param {number} pct @returns {string} text for the label, e.g. "3,1%" */
export const pctLabel = (pct) => `${String(pct).replace(".", ",")}%`;
