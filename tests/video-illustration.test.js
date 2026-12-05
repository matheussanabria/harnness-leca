// @ts-check
"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");
const { validateLinesV2, hashLinesV2 } = require("../ui/server/services/video-script-v2.service");
const { timeItems } = require("../ui/server/services/video-scenes-timing-v2.service");
const { illustrationProblem } = require("../ui/server/services/video-scenes-illustration.service");

const lines = validateLinesV2([{ id: "a", intent: "hook", narration: "Veja pelo método 5W2H.", screen: [{ text: "Uma skill com instruções para tudo", span: [0, 3], role: "focal" }] }]);
const script = { schema: "video-script@2", title: "T", state: "approved", hash: hashLinesV2(lines), lines };
const W = ["O quê", "Por quê", "Quem", "Quando", "Onde", "Como", "Quanto"];

/** @param {any[]} extra @param {any} [focal] */
function docOf(extra, focal = { type: "headline", role: "focal", slot: "lead", screen: 0 }) {
  return { schema: "video-scenes@2", title: "T", format: "9:16", fps: 30, style: "editorial", script_hash: script.hash,
    scenes: [{ id: "a", intent: "hook", layout: "illustrated", background: "bg-a", dur: 6000, blocks: [focal, ...extra] }] };
}
/** @param {any} out @param {string} prefix @returns {number[]} start of each item track */
const starts = (out, prefix) => out.motion.tracks.filter((/** @type {any} */ t) => t.target.startsWith(`${prefix}-i`)).map((/** @type {any} */ t) => t.keys[0].t);

test("CP-01: items at the same word light together, a fraction lights later inside the word", () => {
  const list = { type: "icon-list", role: "background", slot: "list", props: { items: W, at: [3, 3, 3, 3, 3, 3.6, 3.6] } };
  const scene = { blocks: [list] };
  const words = [{ t0: 0, t1: 400 }, { t0: 400, t1: 700 }, { t0: 700, t1: 1200 }, { t0: 2000, t1: 4000 }];
  timeItems(scene, lines[0], words, 6000);
  assert.deepEqual(/** @type {any} */ (list.props).times, [2000, 2000, 2000, 2000, 2000, 3200, 3200]);
  const out = compileScenesV2(docOf([list]), { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  const t = starts(out, "s0b1");
  assert.deepEqual([...new Set(t)], [t[0], t[0] + 1200]);
  assert.equal(t.length, 7);
});

test("CP-02: the rows of the folder tree enter one by one", () => {
  const win = { type: "file-window", role: "background", slot: "window", props: { header: "editor", items: ["skills/", "SKILL.md", "manifest.yaml"], icons: ["folder-open", "file-lines", "file-code"], depth: [0, 1, 1], highlight: 1 } };
  const out = compileScenesV2(docOf([win]), { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  const t = starts(out, "s0b1");
  assert.ok(t.length === 3 && t[0] < t[1] && t[1] < t[2], String(t));
  assert.match(String(out.html), /fa-folder-open[\s\S]*SKILL\.md/);
});

test("CP-03: the nodes of a flow appear step by step, linked by arrows", () => {
  const flow = { type: "icon-flow", role: "background", slot: "flow", props: { items: ["pedido", "lê", "abre"], icons: ["keyboard", "magnifying-glass", "lock-open"] } };
  const out = compileScenesV2(docOf([flow]), { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  const t = starts(out, "s0b1");
  assert.ok(t.length === 3 && t[0] < t[1] && t[1] < t[2], String(t));
  assert.equal((String(out.html).match(/fa-arrow-right/g) || []).length, 2);
});

test("CP-04: a scene with only text is refused with its id; a corner mark does not count", () => {
  const corner = { type: "icon-badge", role: "background", slot: "badge", props: { icon: "gears", corner: true } };
  assert.match(String(illustrationProblem(docOf([corner]))), /cena só com texto \(a\)/);
  assert.equal(illustrationProblem(docOf([{ type: "icon-badge", role: "background", slot: "badge", props: { icon: "gears" } }])), null);
  assert.equal(compileScenesV2(docOf([corner]), { script }).ok, true);
});

test("CP-05: a phrase too wide for one line is refused at compile time, naming scene and block", () => {
  const out = compileScenesV2(docOf([], { type: "key-phrase", role: "focal", slot: "key", screen: 0 }), { script });
  assert.equal(out.ok, false);
  assert.deepEqual([out.errors[0].code, out.errors[0].path.startsWith("scenes[0].blocks[0]")], ["text_too_wide", true]);
});

test("CP-06: an icon outside the allowlist is refused", () => {
  const list = { type: "icon-list", role: "background", slot: "list", props: { items: ["um"], icons: ["skull"] } };
  const out = compileScenesV2(docOf([list]), { script });
  assert.equal(out.errors[0].code, "icon_unknown");
});

test("CP-08: a short stack of the illustrated layout is centred in the text zone", () => {
  const flow = { type: "icon-flow", role: "background", slot: "flow", props: { items: ["um", "dois"] } };
  const html = String(compileScenesV2(docOf([flow]), { script }).html);
  const top = Number((html.match(/data-pid="s0b0"[^>]*top:(\d+)px/) || [])[1]);
  assert.ok(top > 320, `the title starts at ${top}, not at the top of the zone (220)`);
});

test("CP-09: a wrong at is refused with its path, and a new narration drops stale times", () => {
  const bad = { type: "icon-list", role: "background", slot: "list", props: { items: ["um", "dois"], at: [-1] } };
  const out = compileScenesV2(docOf([bad]), { script });
  assert.deepEqual([out.errors[0].code, out.errors[0].path], ["at_invalid", "scenes[0].blocks[1].props.at"]);
  const stale = { type: "icon-list", props: { items: ["um"], times: [900] } };
  const negative = { type: "icon-list", props: { items: ["um"], at: [-1] } };
  timeItems({ blocks: [stale, negative] }, lines[0], [{ t0: 100, t1: 300 }], 6000);
  assert.equal(/** @type {any} */ (stale.props).times, undefined);
  assert.deepEqual(/** @type {any} */ (negative.props).times, [100]);
});
