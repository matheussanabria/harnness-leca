// @ts-check
"use strict";
/**
 * One video-scenes@2 scene -> html plus recipe tracks (EP-30.17). Order of work: resolve texts from the approved
 * line and recipes from the intent, measure the blocks, lay them out with the template, schedule the entries with the
 * motion grammar, render the blocks and expand their entry, beat and emphasis recipes, then the background art and the
 * camera. Pure and deterministic; the scene root and the transitions belong to the document compiler.
 */
const { blockV2, BlockError } = require("./video-blocks");
const { getLayout, textZone, slotWidth, flow, renderArt } = require("./video-layouts");
const { INTENT_DEFAULTS, RECIPES, isAction, expand, resolvePrimary } = require("./video-recipes");
const { ENTRY } = require("./video-recipes/entry");
const { LEAD, SHORT_SCENE_MS, SECONDARY_AMP, MIN_GAP, MAX_GAP, planEntries, afterMoment, emphasisTime, lastKey } = require("./video-recipes/grammar");
const { cameraTrack, SETTLE } = require("./video-recipes/scene");
const { adjustRect, scaleAround, fontProps } = require("./video-blocks/adjust");

/** @typedef {{ path: string, code: string, message: string }} Issue */
/** @typedef {import("./video-recipes/timeline").Timeline} Timeline */

/** @param {Timeline} tl @param {string} name @param {import("./video-recipes/entry").Track[]} tracks */
function write(tl, name, tracks) {
  for (const track of tracks) {
    tl.use(name, track.target);
    for (const k of track.keys) tl.key(track.target, k.t, k.props, k.ease);
  }
}

/** @param {any} scene @param {any} motion @returns {(string | null)[]} wanted secondary entry per secondary block, in order */
function secondaryWish(scene, motion) {
  const sec = motion.secondary;
  const count = scene.blocks.filter((/** @type {any} */ b) => b.role !== "focal").length;
  return Array.from({ length: count }, (_, k) => (Array.isArray(sec) ? sec[k] || null : sec || null));
}

/**
 * @param {{ scene: any, i: number, line: any, profile: any, size: { w: number, h: number }, tl: Timeline, start: number, overlap: number }} o
 *   overlap: ms the scene stays visible under the next transition
 * @returns {{ html: string, errors: Issue[], warnings: Issue[], lint: any, primary: string, entries?: { focal: number, secondary: number[] } }}
 */
function composeScene(o) {
  const { scene, i, line, profile, size, tl, start } = o;
  const at = `scenes[${i}]`;
  const dur = scene.dur;
  /** @type {Issue[]} */ const errors = [];
  /** @type {Issue[]} */ const warnings = [];
  const template = /** @type {import("./video-layouts/templates").Template} */ (getLayout(scene.layout));
  const colors = profile.backgrounds[scene.background];
  const ctx = { profile, background: scene.background, colors, size };
  const zone = textZone(profile, size);
  const motion = { ...(INTENT_DEFAULTS[/** @type {keyof typeof INTENT_DEFAULTS} */ (scene.intent)] || {}), ...(scene.motion || {}) };
  const focalIdx = scene.blocks.findIndex((/** @type {any} */ b) => b.role === "focal");
  const focal = scene.blocks[focalIdx];
  const prim = resolvePrimary(scene.motion && scene.motion.primary, scene.intent, blockV2(focal.type), focal.props || {});
  if (prim.error) errors.push({ path: `${at}.motion.primary`, code: "recipe_not_supported", message: prim.error });
  const wishes = secondaryWish(scene, motion);
  let s = 0;
  const items = scene.blocks.map((/** @type {any} */ b, j) => {
    const impl = blockV2(b.type);
    const adj = b.adjust || {};
    const props = adj.font ? { ...(b.props || {}), ...fontProps(b.type, adj.font) } : b.props || {};
    const isFocal = j === focalIdx;
    const text = b.screen !== undefined ? line && line.screen[b.screen] ? line.screen[b.screen].text : "" : props.text || "";
    let entry = isFocal ? prim.entry : null;
    if (!isFocal) {
      const wish = wishes[s++];
      entry = wish && impl.entries.includes(wish) ? wish : impl.natural(props);
      if (wish && !impl.entries.includes(wish) && Array.isArray(motion.secondary)) warnings.push({ path: `${at}.blocks[${j}]`, code: "recipe_not_supported", message: `${b.type} does not support "${wish}"; it enters with "${entry}"` });
      if (dur < SHORT_SCENE_MS) entry = null; // grammar rule 3: a short scene has only the primary motion
    }
    const input = { text, props, role: b.role, entry, slot: template.slots[b.slot], w: slotWidth(template, b.slot, zone), prefix: `s${i}b${j}`, ctx, action: isFocal && isAction(prim.name) ? prim.name : null };
    return { b, impl, input };
  });

  /** @param {number} j @param {() => any} fn */
  const guard = (j, fn) => {
    try { return fn(); } catch (err) {
      if (!(err instanceof BlockError)) throw err;
      errors.push({ path: `${at}.blocks[${j}].${/** @type {any} */ (err).path}`, code: /** @type {any} */ (err).code, message: err.message });
      return null;
    }
  };
  const sizes = items.map((it, j) => guard(j, () => it.impl.measure(it.input)) || { w: 0, h: 0 });
  if (errors.length) return { html: "", errors, warnings, lint: null, primary: prim.name };
  const laid = flow(template, items.map((it, j) => ({ slot: it.b.slot, w: sizes[j].w, h: sizes[j].h })), zone);
  items.forEach((it, j) => { // EP-30.23: the person's adjustment, after the template
    const adj = it.b.adjust;
    if (!adj || !laid.rects[j]) return;
    laid.rects[j] = adjustRect(laid.rects[j], adj, zone);
  });
  if (laid.overflow) errors.push({ path: `${at}.layout`, code: "layout_overflow", message: `the blocks pass the bottom of the text zone (y ${zone.y1}) at slot "${laid.overflow}"; shorten texts or remove a block` });

  const pre = items.map((it, j) => guard(j, () => it.impl.render({ ...it.input, rect: laid.rects[j], entryAt: 0, remaining: dur, moments: {} })));
  items.forEach((it, j) => { // a scaled block must keep its widest text box inside the text zone
    const scale = it.b.adjust && it.b.adjust.scale;
    const widest = pre[j] && scale ? Math.max(0, ...pre[j].boxes.map((/** @type {any} */ x) => x.w)) : 0;
    if (widest * scale > zone.x1 - zone.x0) errors.push({ path: `${at}.blocks[${j}].adjust.scale`, code: "adjust_too_wide", message: `a scale of ${scale} makes the ${it.b.type} text ${Math.round(widest * scale)} px wide; the text zone is ${zone.x1 - zone.x0} px. Use a smaller scale` });
  });
  if (errors.length) return { html: "", errors, warnings, lint: null, primary: prim.name };
  const settles = pre.map((out, j) => out.settle !== undefined ? out.settle : items[j].input.entry ? /** @type {any} */ (ENTRY)[items[j].input.entry].settle : 120);
  const lead = /** @type {Record<string, number>} */ (LEAD)[i === 0 ? "first" : scene.transition_in || "cut"];
  const entryAt = planEntries({ dur, lead, items: items.map((it, j) => ({ settle: settles[j], after: it.input.props.after })) });

  /** @type {Record<string, { at: number, dur: number, steps?: number }>} */ const moments = {};
  /** @type {number[]} */ const impacts = [];
  /** @type {number[]} */ const punches = [];
  let lastBeat = 0;
  let pushed = false;
  const outs = items.map((it, j) => {
    const gap = j ? Math.max(MIN_GAP, Math.min(MAX_GAP, settles[j - 1])) : 0;
    if (Number.isNaN(entryAt[j])) { entryAt[j] = afterMoment(moments[it.input.props.after], j ? entryAt[j - 1] : lead, dur); pushed = true; }
    else if (pushed && entryAt[j] < entryAt[j - 1] + gap) entryAt[j] = Math.min(dur - 500, entryAt[j - 1] + gap); // blocks after a waiting block keep reading order
    const e = entryAt[j];
    const out = guard(j, () => it.impl.render({ ...it.input, rect: laid.rects[j], entryAt: e, remaining: dur - e, moments }));
    if (!out) return null;
    for (const [name, m] of Object.entries(out.moments || {})) moments[name] = { ...m, at: e + m.at };
    if (out.impact !== undefined) { impacts.push(e + out.impact); if (!moments.impact) moments.impact = { at: e + out.impact, dur: 0 }; }
    for (const p of out.punches || []) punches.push(start + e + p);
    const entry = it.input.entry;
    if (entry) {
      const unit = /** @type {"whole" | "lines" | "words"} */ (/** @type {any} */ (ENTRY)[entry].unit);
      const params = (out.entryParams && out.entryParams[entry]) || {};
      write(tl, entry, expand(entry, out.units[unit], { t: start + e, amp: j === focalIdx ? 1 : SECONDARY_AMP }, params));
    }
    for (const beat of out.beats) {
      const tracks = expand(beat.recipe, beat.targets, { t: start + e + beat.at, until: start + e + (beat.until === undefined ? dur - e : beat.until) }, beat.params);
      if (!beat.hold) lastBeat = Math.max(lastBeat, lastKey(tracks) - start);
      write(tl, beat.recipe, tracks);
    }
    if (out.accent && j !== focalIdx) write(tl, "color-highlight", expand("color-highlight", [out.accent.target], { t: start + e + 750 }, out.accent));
    return out;
  });
  if (errors.length) return { html: "", errors, warnings, lint: null, primary: prim.name };

  outs.forEach((out, j) => { // the scale wraps the finished block; the lint sees the scaled boxes
    const scale = items[j].b.adjust && items[j].b.adjust.scale;
    if (out && scale) Object.assign(out, scaleAround(out.html, out.boxes, laid.rects[j], scale));
  });
  const fOut = outs[focalIdx];
  const emph = emphasisTime({ focalEntry: entryAt[focalIdx], impacts, lastBeat, dur });
  if (fOut.emphasis && RECIPES["scale-emphasis"]) write(tl, "scale-emphasis", expand("scale-emphasis", fOut.emphasis, { t: start + emph }, { peak: fOut.peak || 1.1 }));
  if (fOut.accent) write(tl, "color-highlight", expand("color-highlight", [fOut.accent.target], { t: start + emph }, fOut.accent));

  const end = start + dur + o.overlap;
  /** @type {Record<string, any>} */ const slotRects = {};
  items.forEach((it, j) => { if (!slotRects[it.b.slot]) slotRects[it.b.slot] = laid.rects[j]; });
  const art = renderArt({ art: template.art, profile, colors, prefix: `sc${i}`, size, slots: slotRects, start, end });
  if (motion.hold !== "none") {
    write(tl, "parallax-bg", art.tracks.filter((t) => t.target.includes("-blob")));
    write(tl, "grid-scroll", art.tracks.filter((t) => t.target.endsWith("-grid")));
    if (motion.hold === "camera-drift") {
      const cam = template.camera || { drift: 0.05, rise: -20 };
      const settle = /** @type {Record<string, number>} */ (SETTLE)[scene.transition_in || "cut"] && i > 0 ? 1.12 : undefined;
      write(tl, punches.length ? "punch-zoom" : "camera-drift", [cameraTrack(`sc${i}-cam`, { start, end, settleFrom: settle, punches, drift: cam.drift, rise: cam.rise })]);
    }
  }
  const html = `<div data-pid="sc${i}" style="position:absolute;left:0;top:0;width:${size.w}px;height:${size.h}px;overflow:hidden;background:${colors.color};color:${colors.text};${i ? "opacity:0;" : ""}">`
    + `<div data-pid="sc${i}-cam" class="vs2" style="position:absolute;inset:0;transform-origin:50% 42%;">${art.html}${outs.map((x) => x.html).join("")}</div></div>`;
  const lint = { path: at, dur, blocks: outs.map((x, j) => ({ type: items[j].b.type, role: items[j].b.role === "focal" ? "focal" : "secondary", boxes: x.boxes })) };
  // when the blocks enter, ms from the scene start: the anchors of the sound cues (focal-in, secondary-in:<n>)
  const entries = { focal: entryAt[focalIdx], secondary: entryAt.filter((/** @type {number} */ _, j) => j !== focalIdx) };
  return { html, errors, warnings, lint, primary: prim.name, entries };
}

module.exports = { composeScene };
