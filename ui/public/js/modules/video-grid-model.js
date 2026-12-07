// @ts-check
// Layout grid of the video stage (1080x1920): 12 columns inside safe margins, an 8 px baseline and the bands the social
// apps cover with their own interface. Pure rules; the overlay (prototype-bridge-grid.js) and the Inspector snap read them.

export const STAGE = Object.freeze({ w: 1080, h: 1920 });
export const GRID = Object.freeze({ margin: 64, columns: 12, gutter: 24, baseline: 8, safeTop: 220, safeBottom: 340 });

/** @returns {number} width of one column */
export function columnWidth(grid = GRID, stage = STAGE) {
  return (stage.w - grid.margin * 2 - grid.gutter * (grid.columns - 1)) / grid.columns;
}

/** @returns {{ x: number, w: number }[]} left edge and width of each column */
export function columns(grid = GRID, stage = STAGE) {
  const w = columnWidth(grid, stage);
  return Array.from({ length: grid.columns }, (_, i) => ({ x: grid.margin + i * (w + grid.gutter), w }));
}

/** Rounds a value to the baseline. @param {number} value @param {number} [step] @returns {number} */
export function snap(value, step = GRID.baseline) {
  return Number.isFinite(value) && step > 0 ? Math.round(value / step) * step : value;
}

/** @param {string} value a field text like "13" or "13px" @returns {string} the value snapped to the baseline, text unchanged when it is not a number */
export function snapField(value, step = GRID.baseline) {
  const n = Number.parseFloat(String(value));
  return Number.isFinite(n) && /^-?\d+(\.\d+)?(px)?$/.test(String(value).trim()) ? String(snap(n, step)) : String(value);
}

/** @returns {{ x: number, w: number }} the x and width of `span` columns starting at column `start` (0-based) */
export function span(start, count, grid = GRID, stage = STAGE) {
  const cols = columns(grid, stage);
  const first = cols[Math.max(0, Math.min(start, cols.length - 1))];
  const last = cols[Math.max(0, Math.min(start + count - 1, cols.length - 1))];
  return { x: first.x, w: last.x + last.w - first.x };
}
