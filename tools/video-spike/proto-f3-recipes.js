// @ts-check
"use strict";
/**
 * Hand-written prototype of the Motion 2.0 recipe layer (EP-30.17, phase F3). Each recipe is a pure function that
 * appends motion@1 keys to a timeline builder; names follow motion-2-motion-design.md section 3.2. The future compiler
 * replaces this file; it exists so the owner can approve the look before the engine is built.
 */

/** The three curves of the video (grammar rule 6). linear and steps()/linear() stairs are timing, not curves. */
const EASE = {
  out: "cubic-bezier(.16,1,.3,1)",
  pop: "cubic-bezier(.34,1.56,.64,1)",
  in: "cubic-bezier(.7,0,.84,0)",
};

/** Stair easing with ease-out pacing: n jumps, each a 3% ramp, fast at the start and slower at the end. @param {number} n */
function stairs(n) {
  const at = Array.from({ length: n }, (_, i) => 4 + 86 * Math.pow(i / Math.max(1, n - 1), 1.5));
  const stops = ["0"];
  at.forEach((p, i) => {
    const from = +(i / n).toFixed(4);
    const to = +((i + 1) / n).toFixed(4);
    stops.push(`${from} ${p.toFixed(1)}%`, `${to} ${(p + 3).toFixed(1)}%`);
  });
  stops.push("1");
  return `linear(${stops.join(", ")})`;
}

function createTimeline() {
  /** @type {Map<string, Map<number, { props: Record<string, string | number>, ease?: string }>>} */
  const tracks = new Map();
  /** @type {Map<string, Set<string>>} recipe -> targets, for the README table */
  const usage = new Map();
  return {
    /** @param {string} target @param {number} t @param {Record<string, string | number>} props @param {string} [ease] */
    key(target, t, props, ease) {
      const ms = Math.round(t);
      if (!tracks.has(target)) tracks.set(target, new Map());
      const keys = /** @type {Map<number, any>} */ (tracks.get(target));
      const prev = keys.get(ms);
      keys.set(ms, prev ? { props: { ...prev.props, ...props }, ease: ease || prev.ease } : { props, ease });
    },
    /** @param {string} recipe @param {string} target */
    use(recipe, target) {
      if (!usage.has(recipe)) usage.set(recipe, new Set());
      /** @type {Set<string>} */ (usage.get(recipe)).add(target);
    },
    usage,
    /** @param {{ duration: number, fps: number, size: { w: number, h: number } }} header */
    build(header) {
      const out = [];
      for (const [target, keys] of tracks) {
        const list = [...keys.entries()].sort((a, b) => a[0] - b[0]).map(([t, k]) => (k.ease ? { t, props: k.props, ease: k.ease } : { t, props: k.props }));
        out.push({ target, keys: list });
      }
      return { schema: "motion@1", duration: header.duration, fps: header.fps, size: header.size, tracks: out };
    },
  };
}

/** @typedef {ReturnType<typeof createTimeline>} Timeline */
const ty = (/** @type {number|string} */ y, /** @type {number} */ s = 1) => `translateY(${typeof y === "number" ? `${y}px` : y}) scale(${s})`;

const R = {
  /** fade-up: opacity and 48 px rise. @param {Timeline} tl @param {string} id @param {number} t */
  fadeUp(tl, id, t, dist = 48, dur = 450) {
    tl.use("fade-up", id);
    tl.key(id, t, { opacity: 0, transform: ty(dist) });
    tl.key(id, t + dur, { opacity: 1, transform: ty(0) }, EASE.out);
  },
  /** pop-overshoot: scale from `from` to 1 on the overshoot curve. @param {Timeline} tl @param {string} id @param {number} t */
  popOvershoot(tl, id, t, from = 0.4, dur = 520, y = 0) {
    tl.use("pop-overshoot", id);
    tl.key(id, t, { opacity: 0, transform: ty(y, from) });
    tl.key(id, t + dur, { opacity: 1, transform: ty(0, 1) }, EASE.pop);
  },
  /** mask-up: text rises inside a window that has overflow: hidden in the template (1 track per line). */
  maskUp(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, dur = 620) {
    tl.use("mask-up", id);
    tl.key(id, t, { transform: ty("115%") });
    tl.key(id, t + dur, { transform: ty("0%") }, EASE.out);
  },
  /** stagger-up: words rise one after another, 90 ms apart. @param {Timeline} tl @param {string[]} ids @param {number} t */
  staggerUp(tl, ids, t, stagger = 90, dist = 90) {
    ids.forEach((id, i) => {
      tl.use("stagger-up", id);
      tl.key(id, t + i * stagger, { opacity: 0, transform: ty(dist, 0.92) });
      tl.key(id, t + i * stagger + 520, { opacity: 1, transform: ty(0, 1) }, EASE.out);
    });
  },
  /** scale-emphasis: 1 -> peak -> 1 on the spoken word. @param {Timeline} tl @param {string} id @param {number} t */
  scaleEmphasis(tl, id, t, peak = 1.12, dur = 420) {
    tl.use("scale-emphasis", id);
    tl.key(id, t, { transform: ty(0, 1) });
    tl.key(id, t + dur * 0.45, { transform: ty(0, peak) }, EASE.out);
    tl.key(id, t + dur, { transform: ty(0, 1) }, EASE.out);
  },
  /** color-highlight: the keyword takes the accent colour. */
  colorHighlight(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, /** @type {string} */ from, /** @type {string} */ to, dur = 260) {
    tl.use("color-highlight", id);
    tl.key(id, t, { color: from });
    tl.key(id, t + dur, { color: to }, EASE.out);
  },
  /** tracking-in: letter-spacing closes while the word appears. */
  trackingIn(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, from = "0.3em", to = "0em", dur = 700) {
    tl.use("tracking-in", id);
    tl.key(id, t, { opacity: 0, "letter-spacing": from });
    tl.key(id, t + dur, { opacity: 1, "letter-spacing": to }, EASE.out);
  },
  /** draw-line: SVG stroke with pathLength=1 goes from hidden to drawn. */
  drawLine(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, dur = 480, ease = EASE.out) {
    tl.use("draw-line", id);
    tl.key(id, t, { "stroke-dashoffset": 1 });
    tl.key(id, t + dur, { "stroke-dashoffset": 0 }, ease);
  },
  /** count-up: a digit strip slides row by row with an ease-out stair (no script). */
  countUp(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, rows = 7, rowH = 250, dur = 2000) {
    tl.use("count-up", id);
    tl.key(id, t, { transform: ty(0) });
    tl.key(id, t + dur, { transform: ty(-(rows - 1) * rowH) }, stairs(rows - 1));
  },
  /** bar-to: a bar width moves to a value, optionally on the same stair as a counter. */
  barTo(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, /** @type {number} */ from, /** @type {number} */ to, dur = 2000, ease = EASE.out) {
    tl.use("bar-to", id);
    tl.key(id, t, { width: from });
    tl.key(id, t + dur, { width: to }, ease);
  },
  /** type-chars: a monospace box widens one character per step (ch units), so a caret after it follows. */
  typeChars(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, /** @type {number} */ chars, perChar = 55) {
    tl.use("type-chars", id);
    tl.key(id, t, { width: "0ch" });
    tl.key(id, t + chars * perChar, { width: `${chars}ch` }, `steps(${chars}, end)`);
  },
  /** blink: caret on/off with hard steps. */
  blink(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t0, /** @type {number} */ t1, period = 450) {
    tl.use("blink", id);
    let on = 1;
    for (let t = t0; t <= t1; t += period) { tl.key(id, t, { opacity: on }, "step-end"); on = 1 - on; }
  },
  /** cursor-click: the pointer travels to a point and presses. Positions are the pointer tip in px. */
  cursorClick(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number[]} */ from, /** @type {number[]} */ to, /** @type {number} */ t, travel = 520) {
    tl.use("cursor-click", id);
    const at = (/** @type {number[]} */ p, /** @type {number} */ s) => `translate(${p[0]}px, ${p[1]}px) scale(${s})`;
    tl.key(id, t, { opacity: 0, transform: at(from, 1) });
    tl.key(id, t + 120, { opacity: 1 });
    tl.key(id, t + travel, { transform: at(to, 1) }, EASE.out);
    tl.key(id, t + travel + 110, { transform: at(to, 0.82) }, EASE.out);
    tl.key(id, t + travel + 300, { transform: at(to, 1) }, EASE.pop);
    tl.key(id, t + travel + 900, { opacity: 0, transform: at([to[0] + 90, to[1] + 140], 1) }, EASE.out);
  },
  /** press: a button sinks and comes back (the cursor's target). */
  press(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t) {
    tl.use("press", id);
    tl.key(id, t, { transform: "scale(1)" });
    tl.key(id, t + 110, { transform: "scale(0.86)" }, EASE.out);
    tl.key(id, t + 330, { transform: "scale(1)" }, EASE.pop);
  },
  /** ripple: a ring grows and fades from the pressed point. */
  ripple(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, dur = 700) {
    tl.use("ripple", id);
    tl.key(id, t, { opacity: 0.9, transform: "scale(1)" });
    tl.key(id, t + dur, { opacity: 0, transform: "scale(2.6)" }, EASE.out);
  },
  /** toggle-flip: knob slides and the track takes the accent colour. */
  toggleFlip(/** @type {Timeline} */ tl, /** @type {string} */ trackId, /** @type {string} */ knobId, /** @type {number} */ t, /** @type {string[]} */ colors, dx = 90) {
    tl.use("toggle-flip", knobId);
    tl.key(knobId, t, { transform: "translateX(0px)" });
    tl.key(knobId, t + 320, { transform: `translateX(${dx}px)` }, EASE.pop);
    tl.key(trackId, t, { "background-color": colors[0] });
    tl.key(trackId, t + 220, { "background-color": colors[1] }, EASE.out);
  },
  /** stamp-drop: rotated stamp falls from 2.4x onto the card. */
  stampDrop(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, rot = -10) {
    tl.use("stamp-drop", id);
    tl.key(id, t, { opacity: 0, transform: `rotate(${rot}deg) scale(2.4)` });
    tl.key(id, t + 380, { opacity: 1, transform: `rotate(${rot}deg) scale(1)` }, EASE.pop);
  },
  /** glow: text-shadow in the accent colour (reference E). */
  glow(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t, /** @type {string} */ rgb, dur = 500) {
    tl.use("glow", id);
    tl.key(id, t, { "text-shadow": `0 0 0px rgba(${rgb},0)` });
    tl.key(id, t + dur, { "text-shadow": `0 0 56px rgba(${rgb},.9)` }, EASE.out);
  },
  /** camera-drift / punch-zoom: scene wrapper scale, as segments [t, scale, ease]. */
  camera(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {[number, number, number, string?][]} */ points) {
    tl.use(points.some((p) => p[3] === EASE.pop) ? "punch-zoom" : "camera-drift", id);
    points.forEach(([t, s, y, ease]) => tl.key(id, t, { transform: `translateY(${y}px) scale(${s})` }, ease || "linear"));
  },
  /** parallax-bg: background shape drifts slowly over the scene. */
  parallaxBg(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t0, /** @type {number} */ t1, dx = 120, dy = -80, s = 1.15) {
    tl.use("parallax-bg", id);
    tl.key(id, t0, { transform: "translate(0px, 0px) scale(1)" });
    tl.key(id, t1, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }, "linear");
  },
  /** grid-scroll: background-position of a texture moves for the whole scene. */
  gridScroll(/** @type {Timeline} */ tl, /** @type {string} */ id, /** @type {number} */ t0, /** @type {number} */ t1, dy = -270) {
    tl.use("grid-scroll", id);
    tl.key(id, t0, { "background-position": "0px 0px" });
    tl.key(id, t1, { "background-position": `0px ${dy}px` }, "linear");
  },
};

module.exports = { EASE, R, createTimeline, stairs };
