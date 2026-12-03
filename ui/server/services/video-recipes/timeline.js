// @ts-check
"use strict";
/**
 * Timeline builder of the recipe expander (EP-30.17, Motion 2.0 F3). Recipes append keys; the builder keeps one
 * motion@1 track per target (rule of the format) by merging keys that land on the same millisecond, and remembers
 * which recipe touched which target. Pure and deterministic: tracks come out in first-touch order, keys sorted by time.
 */

/** The three curves of a video (motion grammar rule 6). linear, steps() and linear() stairs are timing, not curves. */
const EASE = Object.freeze({
  out: "cubic-bezier(.16,1,.3,1)",
  pop: "cubic-bezier(.34,1.56,.64,1)",
  in: "cubic-bezier(.7,0,.84,0)",
});

/**
 * Stair easing with ease-out pacing: n jumps, each a 3% ramp, fast at the start and slower at the end.
 * A counter strip and a bar that share it land on the same frames.
 * @param {number} n @returns {string} a CSS linear() easing
 */
function stairs(n) {
  const count = Math.max(1, Math.min(20, Math.round(n)));
  const stops = ["0"];
  for (let i = 0; i < count; i++) {
    const p = 4 + 86 * Math.pow(i / Math.max(1, count - 1), 1.5);
    stops.push(`${+(i / count).toFixed(4)} ${p.toFixed(1)}%`, `${+((i + 1) / count).toFixed(4)} ${(p + 3).toFixed(1)}%`);
  }
  stops.push("1");
  return `linear(${stops.join(", ")})`;
}

/** @typedef {Record<string, string | number>} Props */
/** @typedef {{ t: number, props: Props, ease?: string }} Key */

/**
 * @param {{ duration: number }} opts keys are clamped to [0, duration]
 */
function createTimeline({ duration }) {
  /** @type {Map<string, Map<number, { props: Props, ease?: string }>>} */
  const tracks = new Map();
  /** @type {Map<string, Set<string>>} recipe -> targets */
  const usage = new Map();
  const clamp = (/** @type {number} */ t) => Math.max(0, Math.min(duration, Math.round(t)));
  return {
    /**
     * Adds (or merges) one key. A later write to the same ms keeps earlier props and overrides the ones it repeats.
     * @param {string} target @param {number} t @param {Props} props @param {string} [ease]
     */
    key(target, t, props, ease) {
      const ms = clamp(t);
      if (!tracks.has(target)) tracks.set(target, new Map());
      const keys = /** @type {Map<number, { props: Props, ease?: string }>} */ (tracks.get(target));
      const prev = keys.get(ms);
      keys.set(ms, prev ? { props: { ...prev.props, ...props }, ease: ease || prev.ease } : { props: { ...props }, ease });
    },
    /** @param {string} recipe @param {string} target */
    use(recipe, target) {
      if (!usage.has(recipe)) usage.set(recipe, new Set());
      /** @type {Set<string>} */ (usage.get(recipe)).add(target);
    },
    /** @returns {number} tracks so far */
    size: () => tracks.size,
    usage,
    /** @returns {{ target: string, keys: Key[] }[]} */
    tracks() {
      /** @type {{ target: string, keys: Key[] }[]} */
      const out = [];
      for (const [target, keys] of tracks) {
        const list = [...keys.entries()].sort((a, b) => a[0] - b[0])
          .map(([t, k]) => (k.ease ? { t, props: k.props, ease: k.ease } : { t, props: k.props }));
        out.push({ target, keys: list });
      }
      return out;
    },
  };
}

/** @typedef {ReturnType<typeof createTimeline>} Timeline */

/** @param {number | string} y @param {number} [s] @returns {string} translateY plus scale */
const ty = (y, s = 1) => `translateY(${typeof y === "number" ? `${Math.round(y)}px` : y}) scale(${+s.toFixed(3)})`;

module.exports = { EASE, stairs, createTimeline, ty };
