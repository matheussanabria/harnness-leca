// @ts-check
"use strict";
/**
 * EP-37.05: frame position keys of a vertical destination. A key `{ atMs, x }` says that from `atMs` (counted from
 * the start of the clip) the 9:16 frame sits at `x` (0 left, 1 right); it gets there in a straight line over 400 ms.
 * Before the first key the frame sits at the destination's `cropX`, or the centre. Pure: no file, no ffmpeg.
 */

const MAX_KEYS = 8;
const RAMP_MS = 400;
const CENTRE = 0.5;

/** @typedef {{ atMs: number, x: number }} CropKey */

/**
 * @param {unknown} value @param {number} clipMs length of the clip @returns {string | null} why the keys are not valid, null when they are
 */
function cropKeysProblem(value, clipMs) {
  if (!Array.isArray(value) || value.length < 1 || value.length > MAX_KEYS) return `cropKeys precisa ser uma lista de 1 a ${MAX_KEYS} pontos.`;
  let last = -1;
  for (const k of value) {
    if (!k || typeof k !== "object" || Array.isArray(k)) return "cada ponto de cropKeys precisa ser um objeto.";
    if (Object.keys(k).some((key) => key !== "atMs" && key !== "x")) return "cada ponto de cropKeys so tem atMs e x.";
    if (!Number.isInteger(k.atMs) || k.atMs < 0 || k.atMs >= clipMs) return "atMs precisa ser um inteiro de 0 ate a duracao do corte, em milissegundos.";
    if (k.atMs <= last) return "os pontos de cropKeys precisam estar em ordem de tempo, sem tempo repetido.";
    if (typeof k.x !== "number" || !(k.x >= 0 && k.x <= 1)) return "x de cropKeys precisa ser um numero de 0 a 1.";
    last = k.atMs;
  }
  return null;
}

/** @param {number} n @returns {string} a short decimal for an ffmpeg expression */
const num = (n) => String(Number(n.toFixed(4)));

/**
 * The ffmpeg expression of the frame position (0 to 1) over the output time `t`, in seconds.
 * @param {number | undefined} base cropX of the destination @param {CropKey[]} keys
 */
function positionExpression(base, keys) {
  let before = base ?? CENTRE;
  const terms = keys.map((k) => {
    const term = `${num(k.x - before)}*clip((t-${num(k.atMs / 1000)})/${num(RAMP_MS / 1000)},0,1)`;
    before = k.x;
    return term;
  });
  return `${num(base ?? CENTRE)}+${terms.join("+")}`;
}

/** The position at `tMs`, the same curve as the expression. @param {number | undefined} base @param {CropKey[]} keys @param {number} tMs */
function positionAt(base, keys, tMs) {
  let before = base ?? CENTRE;
  let pos = before;
  for (const k of keys) {
    const ramp = Math.min(1, Math.max(0, (tMs - k.atMs) / RAMP_MS));
    pos += (k.x - before) * ramp;
    before = k.x;
  }
  return pos;
}

/**
 * The part of a clip from `fromMs` to `toMs` (clip time): the keys that fall in it, counted from `fromMs`, and the
 * position the part starts at (the last key before it, so no ramp is cut in half).
 * @param {number | undefined} base @param {CropKey[]} keys @param {number} fromMs @param {number} toMs
 * @returns {{ cropX: number | undefined, cropKeys: CropKey[] }}
 */
function keysForPart(base, keys, fromMs, toMs) {
  const earlier = keys.filter((k) => k.atMs < fromMs);
  const start = earlier.length ? earlier[earlier.length - 1].x : base;
  return { cropX: start, cropKeys: keys.filter((k) => k.atMs >= fromMs && k.atMs < toMs).map((k) => ({ atMs: k.atMs - fromMs, x: k.x })) };
}

module.exports = { cropKeysProblem, positionExpression, positionAt, keysForPart, MAX_KEYS, RAMP_MS };
