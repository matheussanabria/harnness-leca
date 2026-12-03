// @ts-check
"use strict";
/**
 * Presence of a block on screen (EP-30.15, motion design 3.3 rules 4 and 5): a hold (slow continuous scale and drift of
 * the whole block, so nothing stays frozen) and a short exit before the next scene. One track on the slot wrapper
 * (`data-pid` = block prefix), so it never competes with the entry tracks of the inner elements.
 */
const { px } = require("./layout");

const EXIT_MS = 160; // motion design 3.3: 120 to 200 ms
const HOLD = { focal: { scale: 0.04, drift: 32 }, secondary: { scale: 0.02, drift: 16 } };
const EXIT_DRIFT = 14;
const MIN_EXIT_SCENE_MS = 800;

/**
 * @param {any} ctx block context; `ctx.role` is "focal" or "secondary", `ctx.exit` false when the scene ends in a cut or is the last
 * @param {"top" | "center" | "bottom"} slot the drift moves away from the edge the slot sits on, so the text stays in the safe box
 * @returns {{ target: string, keys: { t: number, props: Record<string, unknown>, ease?: string }[] }}
 */
function presenceTrack(ctx, slot) {
  const hold = ctx.role === "focal" ? HOLD.focal : HOLD.secondary;
  const sign = slot === "top" ? 1 : -1;
  const drift = sign * px(ctx, hold.drift);
  const at = (/** @type {number} */ ms) => ctx.t0 + Math.max(0, Math.min(ctx.dur, Math.round(ms)));
  const pose = (/** @type {number} */ k, /** @type {number} */ dy, /** @type {number} */ opacity) => ({ opacity, transform: `scale(${(1 + hold.scale * k).toFixed(4)}) translateY(${dy}px)` });
  const exit = ctx.exit !== false && ctx.dur >= MIN_EXIT_SCENE_MS;
  const holdEnd = exit ? ctx.dur - EXIT_MS : ctx.dur;
  const keys = [
    { t: at(0), props: pose(0, 0, 1) },
    { t: at(holdEnd), props: pose(1, drift, 1), ease: "linear" },
  ];
  if (exit) keys.push({ t: at(ctx.dur), props: pose(1, drift + sign * px(ctx, EXIT_DRIFT), 0), ease: "ease-in" });
  return { target: ctx.prefix, keys };
}

module.exports = { presenceTrack, EXIT_MS };
