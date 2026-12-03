// @ts-check
"use strict";
/**
 * Background art of a template (EP-30.17, direction of art A of the F3 prototype): a texture (dots, grid or diagonal
 * lines), thin rings or rays and blurred colour blobs, all from the profile palette. The art never carries text. Its
 * hold motion (blob parallax, grid scroll) keeps a scene alive between the beats of the blocks.
 */
const { parallaxTrack, gridScrollTrack } = require("../video-recipes/scene");
const { rgba } = require("../video-recipes/emphasis");

/** @typedef {import("./templates").Art} Art */
/** @typedef {import("./flow").Rect} Rect */

/** @param {string} hex @returns {boolean} the colour is light (text on it is dark) */
function isLight(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return 0.299 * r + 0.587 * g + 0.114 * b > 150;
}

/** @param {any} profile @param {"warm" | "deep" | "shade"} tone @returns {string} hex colour of a blob tone */
function toneColor(profile, tone) {
  const b = profile.backgrounds;
  return tone === "warm" ? b["bg-a"].accent : tone === "deep" ? b["bg-c"].color : b["bg-a"].color;
}

/** @param {Rect | undefined} r @param {number[]} dflt @returns {number[]} centre of a rect */
const centre = (r, dflt) => (r ? [r.x + r.w / 2, r.y + r.h / 2] : dflt);

/**
 * @param {{ art: Art, profile: any, colors: { color: string, text: string, accent: string }, prefix: string, size: { w: number, h: number },
 *   slots: Record<string, Rect>, start: number, end: number }} o end includes the time the scene stays visible under the next transition
 * @returns {{ html: string, tracks: import("../video-recipes/entry").Track[] }}
 */
function renderArt(o) {
  const { art, colors: c, prefix, size } = o;
  const light = isLight(c.color);
  const parts = [];
  const tracks = [];
  for (const layer of art.layers) {
    if (layer === "dots") {
      const dot = light ? rgba(c.accent, 0.12) : rgba(c.text, 0.07);
      parts.push(`<div style="position:absolute;inset:-80px;background-image:radial-gradient(${dot} 2.2px,transparent 2.6px);background-size:54px 54px;"></div>`);
    } else if (layer === "grid") {
      const line = rgba(c.text, 0.11);
      parts.push(`<div data-pid="${prefix}-grid" style="position:absolute;inset:0;background-image:linear-gradient(${line} 2px,transparent 2px),linear-gradient(90deg,${line} 2px,transparent 2px);background-size:90px 90px;"></div>`);
      tracks.push(gridScrollTrack(`${prefix}-grid`, o.start, o.end, art.scroll || -270));
    } else if (layer === "diagonal") {
      parts.push(`<div style="position:absolute;inset:0;background:repeating-linear-gradient(-35deg,${rgba(c.accent, 0.06)} 0 2px,transparent 2px 46px);"></div>`);
    } else if (layer === "rings" && art.rings) {
      const [cx, cy] = art.rings.around ? centre(o.slots[art.rings.around], [size.w / 2, size.h / 2]) : [art.rings.cx || 0, art.rings.cy || 0];
      const r = art.rings.r;
      const top = Math.round(cy + (art.rings.dy || 0) - r - 20);
      const stroke = light ? rgba(c.accent, 0.22) : rgba(c.text, 0.1);
      parts.push(`<svg style="position:absolute;left:${Math.round(cx - r - 20)}px;top:${top}px;" width="${2 * r + 40}" height="${2 * r + 40}" viewBox="0 0 ${2 * r + 40} ${2 * r + 40}" fill="none" stroke="${stroke}" stroke-width="2.5">`
        + `<circle cx="${r + 20}" cy="${r + 20}" r="${r}"/><circle cx="${r + 20}" cy="${r + 20}" r="${r - 30}" stroke-dasharray="5 15"/></svg>`);
    } else if (layer === "rays" && art.rays) {
      const [cx, cy] = centre(o.slots[art.rays.around], [size.w / 2, size.h * 0.36]).map(Math.round);
      const ends = [[-200, -100], [300, -200], [800, -200], [1300, -100], [1400, 900], [1300, 1900], [700, 2100], [100, 2100], [-300, 1700], [-300, 800]];
      const d = ends.map(([x, y]) => `M${cx} ${cy} L${x} ${y}`).join(" ");
      parts.push(`<svg style="position:absolute;left:0;top:0;" width="${size.w}" height="${size.h}" viewBox="0 0 ${size.w} ${size.h}" stroke="${rgba(c.text, 0.07)}" stroke-width="2"><path d="${d}"/></svg>`);
    } else if (layer === "blobs") {
      art.blobs.forEach((b, k) => {
        const pid = `${prefix}-blob${k}`;
        parts.push(`<div data-pid="${pid}" style="position:absolute;left:${b.x}px;top:${b.y}px;width:${b.d}px;height:${b.h || b.d}px;border-radius:50%;filter:blur(90px);background:${rgba(toneColor(o.profile, b.tone), b.alpha)};"></div>`);
        tracks.push(parallaxTrack(pid, o.start, o.end, b.move));
      });
    }
  }
  return { html: parts.join(""), tracks };
}

module.exports = { renderArt, isLight, toneColor };
