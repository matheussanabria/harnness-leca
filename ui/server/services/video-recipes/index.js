// @ts-check
"use strict";
/**
 * Recipe catalogue of video-scenes@2 (EP-30.17, motion design 3.2): entry, emphasis and action recipes as pure
 * functions (targets, ctx, params) -> motion@1 tracks, the hold, exit and transition names, and the defaults per
 * narrative intent (3.1). `apply` writes a recipe into a timeline builder, which merges keys per target.
 */
const { ENTRY } = require("./entry");
const { EMPHASIS } = require("./emphasis");
const { ACTION } = require("./action");
const { TRANSITIONS, HOLDS, EXITS } = require("./scene");

/** Recipe used by scenes upgraded from video-scenes@1: the animation built into each first-library block. */
const LEGACY = "legacy";

/** @type {Record<string, { fn: Function, kind: "entry" | "emphasis" | "action" }>} */
const RECIPES = {};
for (const [name, r] of Object.entries(ENTRY)) RECIPES[name] = { fn: r.fn, kind: "entry" };
for (const [name, r] of Object.entries(EMPHASIS)) RECIPES[name] = { fn: r.fn, kind: "emphasis" };
for (const [name, r] of Object.entries(ACTION)) RECIPES[name] = { fn: r.fn, kind: "action" };

/**
 * Defaults per intent (motion design 3.1). `primary` is a preference list: the compiler takes the first one the focal
 * block supports (an entry it accepts or an action it performs). `secondary` null means each block's natural entry.
 */
const INTENT_DEFAULTS = Object.freeze({
  hook: { primary: ["pop-overshoot", "tracking-in"], secondary: null, hold: "camera-drift", exit: "auto" },
  reveal: { primary: ["mask-up", "fade-up"], secondary: null, hold: "camera-drift", exit: "auto" },
  enumerate: { primary: ["pop-overshoot", "fade-up"], secondary: "stagger-up", hold: "camera-drift", exit: "auto" },
  contrast: { primary: ["pop-overshoot", "fade-up"], secondary: null, hold: "camera-drift", exit: "auto" },
  quantify: { primary: ["count-up", "pop-overshoot"], secondary: "mask-up", hold: "camera-drift", exit: "auto" },
  emphasize: { primary: ["pop-overshoot", "tracking-in"], secondary: null, hold: "camera-drift", exit: "auto" },
  "transition-section": { primary: ["mask-side", "fade-up"], secondary: null, hold: "camera-drift", exit: "auto" },
  demo: { primary: ["cursor-click", "fade-up"], secondary: null, hold: "camera-drift", exit: "auto" },
  cta: { primary: ["pop-overshoot", "fade-up"], secondary: null, hold: "camera-drift", exit: "auto" },
});

/** @param {string} name */
const isEntry = (name) => Boolean(RECIPES[name]) && RECIPES[name].kind === "entry";
/** @param {string} name */
const isAction = (name) => Boolean(RECIPES[name]) && RECIPES[name].kind === "action";
/** @returns {string[]} every recipe name a scene may write in motion.primary or motion.secondary */
const primaryNames = () => Object.keys(RECIPES).filter((n) => isEntry(n) || isAction(n));

/**
 * Pure expansion of one recipe.
 * @param {string} name @param {string[]} targets @param {{ t: number, amp?: number, until?: number }} ctx @param {any} [params]
 * @returns {import("./entry").Track[]}
 */
function expand(name, targets, ctx, params = {}) {
  const r = RECIPES[name];
  if (!r) throw new Error(`unknown recipe "${name}"`);
  return r.fn(targets, ctx, params || {});
}

/**
 * Expands a recipe into a timeline builder.
 * @param {import("./timeline").Timeline} tl @param {string} name @param {string[]} targets @param {{ t: number, amp?: number, until?: number }} ctx @param {any} [params]
 */
function apply(tl, name, targets, ctx, params) {
  for (const track of expand(name, targets, ctx, params)) {
    tl.use(name, track.target);
    for (const k of track.keys) tl.key(track.target, k.t, k.props, k.ease);
  }
}

/**
 * Resolves the primary recipe of a scene for its focal block.
 * @param {string | undefined} asked motion.primary of the scene
 * @param {string | null} intent @param {{ entries: string[], actions: string[], natural: Function }} block @param {any} props
 * @returns {{ name: string, entry: string, error?: string }} the primary and the entry the focal block uses
 */
function resolvePrimary(asked, intent, block, props) {
  const supports = (/** @type {string} */ n) => block.entries.includes(n) || block.actions.includes(n);
  const natural = block.natural(props);
  if (asked) {
    if (!supports(asked)) return { name: asked, entry: natural, error: `the focal block does not support "${asked}"; it supports ${[...block.entries, ...block.actions].join(", ")}` };
    return { name: asked, entry: isEntry(asked) ? asked : natural };
  }
  const list = intent ? /** @type {any} */ (INTENT_DEFAULTS)[intent].primary : [];
  const name = list.find(supports) || natural;
  return { name, entry: isEntry(name) ? name : natural };
}

module.exports = { RECIPES, LEGACY, INTENT_DEFAULTS, TRANSITIONS, HOLDS, EXITS, isEntry, isAction, primaryNames, expand, apply, resolvePrimary };
