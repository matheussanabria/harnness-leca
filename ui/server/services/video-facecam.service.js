// @ts-check
"use strict";
/**
 * EP-37.06: the small facecam window of a vertical video. `facecam` names where the facecam is on the picture (a
 * rectangle, as fractions of the picture) and how it shows: corner, width (15% to 40% of the vertical width, never
 * more), shape (rectangle, rounded corners, circle) and border. The filter crops the rectangle, scales it, shapes it
 * with a mask, paints the border and lays it over the video. Pure: no file, no ffmpeg.
 */

const CORNERS = ["tr", "tl", "br", "bl"];
const SHAPES = ["rect", "rounded", "circle"];
const MIN_SIDE = 0.05;
const MIN_SIZE = 0.15;
const MAX_SIZE = 0.4;
const DEFAULT_SIZE = 0.28;
const MAX_BORDER = 8;
const DEFAULT_BORDER = 3;
const DEFAULT_COLOR = "#ffffff";
const MARGIN = 24; // px on a 1080-wide video
const ROUND = 0.12; // corner radius, share of the window width

/** @typedef {{ x: number, y: number, w: number, h: number, corner?: string, size?: number, shape?: string, borderWidth?: number, borderColor?: string }} Facecam */

/** @param {unknown} v */
const isNum = (v) => typeof v === "number" && Number.isFinite(v);

/** @param {unknown} value @returns {string | null} why the facecam is not valid, null when it is */
function facecamProblem(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "facecam precisa ser um objeto.";
  const f = /** @type {Record<string, unknown>} */ (value);
  const known = ["x", "y", "w", "h", "corner", "size", "shape", "borderWidth", "borderColor"];
  if (Object.keys(f).some((k) => !known.includes(k))) return "facecam tem um campo desconhecido.";
  if (![f.x, f.y, f.w, f.h].every(isNum)) return "facecam precisa de x, y, w e h (fracao da imagem, de 0 a 1).";
  const { x, y, w, h } = /** @type {Record<string, number>} */ (f);
  if (x < 0 || y < 0 || w < MIN_SIDE || h < MIN_SIDE || x + w > 1.0001 || y + h > 1.0001) return `o retangulo da facecam precisa ficar dentro da imagem, com largura e altura de pelo menos ${MIN_SIDE}.`;
  if (f.corner !== undefined && !CORNERS.includes(/** @type {string} */ (f.corner))) return "corner da facecam precisa ser tr, tl, br ou bl.";
  if (f.size !== undefined && !(isNum(f.size) && /** @type {number} */ (f.size) >= MIN_SIZE && /** @type {number} */ (f.size) <= MAX_SIZE)) return `size da facecam precisa ser de ${MIN_SIZE} a ${MAX_SIZE} da largura.`;
  if (f.shape !== undefined && !SHAPES.includes(/** @type {string} */ (f.shape))) return "shape da facecam precisa ser rect, rounded ou circle.";
  if (f.borderWidth !== undefined && !(isNum(f.borderWidth) && /** @type {number} */ (f.borderWidth) >= 0 && /** @type {number} */ (f.borderWidth) <= MAX_BORDER)) return `borderWidth da facecam precisa ser de 0 a ${MAX_BORDER}.`;
  if (f.borderColor !== undefined && !(typeof f.borderColor === "string" && /^#[0-9a-fA-F]{6}$/.test(f.borderColor))) return "borderColor da facecam precisa ser #rrggbb.";
  return null;
}

/** @param {number} n @returns {string} a short decimal for an expression */
const num = (n) => String(Number(n.toFixed(4)));

/**
 * The mask of the window as an expression of the position (X, Y) and the size (W, H) that geq gives: the signed
 * distance to the edge (negative inside), for a rectangle with corner radius `r` (a circle is a square with r = W/2).
 * @param {string} r radius expression
 */
const distance = (r) => {
  const dx = `(abs(X+0.5-W/2)-(W/2-${r}))`, dy = `(abs(Y+0.5-H/2)-(H/2-${r}))`;
  return `(hypot(max(${dx},0),max(${dy},0))+min(max(${dx},${dy}),0)-${r})`;
};

/**
 * Filter pieces of the facecam window for a video of `size`.
 * @param {Facecam} f @param {{ w: number, h: number }} size
 * @returns {{ window: string, position: string }} `window` turns the copy of the picture into the shaped window (rgba); `position` is the overlay x:y
 */
function facecamFilter(f, size) {
  const shape = f.shape ?? "rounded";
  const width = Math.max(2, Math.round((f.size ?? DEFAULT_SIZE) * size.w / 2) * 2);
  const border = f.borderWidth ?? DEFAULT_BORDER;
  const color = (f.borderColor ?? DEFAULT_COLOR).slice(1);
  const rgb = [0, 2, 4].map((i) => parseInt(color.slice(i, i + 2), 16));
  const radius = shape === "rect" ? "0" : shape === "circle" ? "min(W,H)/2" : `(${num(ROUND)}*W)`;
  const sdf = distance(radius);
  const scaledBorder = num(border * size.w / 1080);
  const paint = (/** @type {string} */ plane, /** @type {number} */ value) => `${plane}='if(gt(${sdf},-${scaledBorder}),${value},${plane}(X,Y))'`;
  const edge = `a='255*clip(0.5-${sdf},0,1)'`;
  const crop = `crop='iw*${num(f.w)}':'ih*${num(f.h)}':'iw*${num(f.x)}':'ih*${num(f.y)}'`;
  const square = shape === "circle" ? ",crop='min(iw,ih)':'min(iw,ih)'" : "";
  const scale = shape === "circle" ? `scale=${width}:${width}` : `scale=${width}:-2`;
  const geq = border > 0 ? `geq=${paint("r", rgb[0])}:${paint("g", rgb[1])}:${paint("b", rgb[2])}:${edge}` : `geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':${edge}`;
  const m = Math.round(MARGIN * size.w / 1080);
  const corner = f.corner ?? "tr";
  const position = `${corner.endsWith("r") ? `W-w-${m}` : `${m}`}:${corner.startsWith("t") ? `${m}` : `H-h-${m}`}`;
  return { window: `${crop}${square},${scale},format=rgba,${geq}`, position };
}

module.exports = { facecamProblem, facecamFilter, CORNERS, SHAPES, MAX_SIZE, MIN_SIZE };
