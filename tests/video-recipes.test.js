// @ts-check
// EP-30.17 (F3a): recipes are pure and deterministic, give valid motion@1 keys, merge per target; the motion grammar
// schedules entries, emphasis and transitions; the layout templates stack inside the text zone above the type floors.
const test = require("node:test");
const assert = require("node:assert/strict");
const { RECIPES, expand, apply, resolvePrimary, INTENT_DEFAULTS } = require("../ui/server/services/video-recipes");
const { createTimeline, stairs } = require("../ui/server/services/video-recipes/timeline");
const { planEntries, afterMoment, emphasisTime } = require("../ui/server/services/video-recipes/grammar");
const { rootTrack, cameraTrack, TRANSITIONS } = require("../ui/server/services/video-recipes/scene");
const { validateMotion, isValidEase } = require("../ui/server/services/motion-schema.service");
const { getLayout, layoutNames, textZone, flow } = require("../ui/server/services/video-layouts");
const { wrap, fitLines } = require("../ui/server/services/video-layouts/type");
const { blockV2, BLOCK_TYPES_V2 } = require("../ui/server/services/video-blocks");
const { getProfile } = require("../ui/server/services/video-style-profiles.service");
const { INTENTS } = require("../ui/server/services/video-script-v2.service");

const PARAMS = { "count-up": { rows: 4, rowH: 200 }, "bar-to": { from: 0, to: 500 }, "type-chars": { chars: 8 }, "cursor-click": { from: [600, 900], to: [300, 200] },
  "fill-steps": { count: 4 }, "timer-head": { dur: 2000 }, "toggle-flip": { off: "#4A4642", on: "#F08A5D" }, tint: { from: "#FFFFFF", to: "#000000" }, glow: { color: "#F08A5D" } };

test("every recipe is pure and deterministic and gives keys the motion@1 validator accepts", () => {
  for (const name of Object.keys(RECIPES)) {
    const targets = name === "toggle-flip" ? ["a-track", "a-knob"] : ["a-1", "a-2"];
    const ctx = { t: 1000, amp: 1, until: 4000 };
    const one = expand(name, targets, ctx, /** @type {any} */ (PARAMS)[name]);
    assert.deepEqual(expand(name, targets, ctx, /** @type {any} */ (PARAMS)[name]), one, name);
    const tl = createTimeline({ duration: 6000 });
    apply(tl, name, targets, ctx, /** @type {any} */ (PARAMS)[name]);
    const doc = { schema: "motion@1", duration: 6000, fps: 30, size: { w: 1080, h: 1920 }, tracks: tl.tracks() };
    const check = validateMotion(doc, { pids: targets });
    assert.equal(check.ok, true, `${name}: ${JSON.stringify(check.errors.slice(0, 3))}`);
    assert.ok(tl.usage.get(name), name);
  }
});

test("the builder keeps one track per target and merges keys of the same millisecond", () => {
  const tl = createTimeline({ duration: 3000 });
  apply(tl, "pop-overshoot", ["x"], { t: 100 });
  apply(tl, "scale-emphasis", ["x"], { t: 2000 });
  tl.key("x", 100, { color: "#FFFFFF" });
  const tracks = tl.tracks();
  assert.equal(tracks.length, 1);
  assert.deepEqual(tracks[0].keys[0].props, { opacity: 0, transform: "translateY(0px) scale(0.4)", color: "#FFFFFF" });
  assert.deepEqual(tracks[0].keys.map((k) => k.t), [100, 620, 2000, 2189, 2420]);
});

test("secondaries get half the scale amplitude of the primary; stairs and steps are valid easings", () => {
  const focal = expand("pop-overshoot", ["f"], { t: 0, amp: 1 }, { from: 0.4 })[0].keys[0].props.transform;
  const sec = expand("pop-overshoot", ["s"], { t: 0, amp: 0.5 }, { from: 0.4 })[0].keys[0].props.transform;
  assert.match(String(focal), /scale\(0\.4\)/);
  assert.match(String(sec), /scale\(0\.7\)/);
  assert.ok(isValidEase(stairs(6)));
  assert.ok(isValidEase("steps(5, end)"));
});

test("grammar: entries in reading order inside 45% of the scene; waiting blocks follow their moment", () => {
  const at = planEntries({ dur: 3000, lead: 100, items: [{ settle: 600 }, { settle: 600 }, { settle: 600 }, { settle: 600, after: "impact" }] });
  assert.equal(at[0], 100);
  assert.ok(at[1] > at[0] && at[2] > at[1] && at[2] <= 3000 * 0.45, at.join(","));
  assert.ok(Number.isNaN(at[3]));
  assert.equal(afterMoment({ at: 1500, dur: 300 }, at[2], 3000), 2000);
  assert.equal(afterMoment({ at: 2900, dur: 300 }, at[2], 3000), 2500, "never in the last 500 ms");
  assert.equal(emphasisTime({ focalEntry: 300, impacts: [1700], lastBeat: 2600, dur: 3500 }), 1700);
  assert.equal(emphasisTime({ focalEntry: 300, impacts: [], lastBeat: 2600, dur: 3500 }), 2300);
  assert.equal(emphasisTime({ focalEntry: 300, impacts: [], lastBeat: 5000, dur: 3500 }), 2850);
});

test("transitions: each one keeps the scene root valid, and the duration counts inside the new scene", () => {
  for (const name of TRANSITIONS) {
    const tl = createTimeline({ duration: 8000 });
    for (const tr of [rootTrack({ target: "sc0", start: 0, end: 3000, first: true, transitionIn: "cut", nextTransition: name, width: 1080 }),
      rootTrack({ target: "sc1", start: 3000, end: 6000, first: false, transitionIn: name, nextTransition: null, width: 1080 })]) for (const k of tr.keys) tl.key(tr.target, k.t, k.props, k.ease);
    const tracks = tl.tracks();
    assert.equal(validateMotion({ schema: "motion@1", duration: 8000, fps: 30, size: { w: 1080, h: 1920 }, tracks }, { pids: ["sc0", "sc1"] }).ok, true, name);
    assert.ok(tracks[1].keys.every((k) => k.t >= 2999), `${name}: the new scene does not move before it starts`);
  }
  const cam = cameraTrack("cam", { start: 0, end: 5000, punches: [2000] });
  assert.ok(cam.keys.some((k) => k.ease === "cubic-bezier(.34,1.56,.64,1)"), "a punch rides the overshoot curve");
});

test("intent defaults: every intent resolves a primary for its natural block, and an explicit unsupported one is reported", () => {
  for (const intent of INTENTS) assert.ok(/** @type {any} */ (INTENT_DEFAULTS)[intent], intent);
  const counter = blockV2("counter");
  assert.equal(resolvePrimary(undefined, "quantify", counter, {}).name, "count-up");
  assert.equal(resolvePrimary(undefined, "demo", blockV2("prompt-card"), {}).name, "cursor-click");
  assert.equal(resolvePrimary(undefined, "demo", blockV2("key-phrase"), {}).name, "fade-up", "next preference the block supports");
  assert.ok(resolvePrimary("cursor-click", "demo", counter, {}).error);
});

test("layouts: every template stacks inside the text zone of the editorial profile; wraps avoid short words at line ends", () => {
  const profile = getProfile("editorial");
  const zone = textZone(profile, { w: 1080, h: 1920 });
  assert.deepEqual(zone, { x0: 72, x1: 1008, y0: 220, y1: 1440 });
  for (const name of layoutNames()) {
    const t = /** @type {any} */ (getLayout(name));
    const items = Object.keys(t.slots).map((slot) => ({ slot, w: 400, h: 100 }));
    const out = flow(t, items, zone);
    assert.equal(out.overflow, null, name);
    assert.ok(out.rects.every((r) => r.x >= 72 && r.x + r.w <= 1008 && r.y >= 220), name);
  }
  assert.deepEqual(wrap("O agente escreve o roteiro e monta tudo em", 86, "sans", 936), ["O agente escreve", "o roteiro e monta", "tudo em"]);
  assert.deepEqual(fitLines("Quanto tempo você gasta", "sans", 936, [96, 118], 2), { size: 118, lines: ["Quanto tempo", "você gasta"] });
  assert.equal(BLOCK_TYPES_V2.length, 15);
});
