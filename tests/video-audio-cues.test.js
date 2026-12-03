// @ts-check
"use strict";
// Sound cues of video-scenes@2 in the mix plan (EP-30.17 with EP-30.09): both cue shapes, ms and anchors, unplaceable cues.
const test = require("node:test");
const assert = require("node:assert/strict");
const { cueOf } = require("../ui/server/services/video-audio-cues.service");
const { buildMixPlan } = require("../ui/server/services/video-audio-mix-plan.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");
const { benchmark } = require("./helpers/benchmark-v2");

const entries = { focal: 400, secondary: [150, 900] };

test("a @1 cue and a @2 cue with milliseconds give the same time", () => {
  assert.deepEqual(cueOf({ t: 250, cue: "pop" }, undefined), { name: "pop", t: 250 });
  assert.deepEqual(cueOf({ at: 250, name: "pop" }, undefined), { name: "pop", t: 250 });
});

test("focal-in and secondary-in:<n> follow when the blocks enter", () => {
  assert.equal(cueOf({ at: "focal-in", name: "pop" }, entries).t, 400);
  assert.equal(cueOf({ at: "secondary-in:1", name: "click" }, entries).t, 900);
});

test("an anchor that cannot be placed is reported, not played at 0", () => {
  for (const at of ["focal-in", "secondary-in:5", "word:3", -5, undefined]) {
    const cue = cueOf({ at, name: "pop" }, at === "focal-in" ? undefined : entries);
    assert.equal(cue.name, "", String(at));
    assert.match(String(cue.warning), /cannot be placed/);
  }
});

test("the plan places @2 cues at scene start + time and warns about the rest", () => {
  const doc = { scenes: [{ id: "a", dur: 2000, sfx: [{ at: "focal-in", name: "pop" }] }, { id: "b", dur: 3000, sfx: [{ at: 100, name: "whoosh" }, { at: "word:2", name: "click" }, { at: 0, name: "nope" }] }] };
  const plan = buildMixPlan({ doc, entries: [{ focal: 400, secondary: [] }, undefined] });
  assert.deepEqual(plan.clips.map((c) => [c.cue, c.startMs]), [["pop", 400], ["whoosh", 2100]]);
  assert.equal(plan.warnings.length, 2);
});

test("the compiler of a @2 video tells when the blocks of every scene enter", () => {
  const { script, doc } = benchmark();
  const out = compileScenesV2(doc, { script });
  assert.ok(out.ok, JSON.stringify(out.errors));
  const entriesOf = /** @type {any[]} */ (out.stats.entries);
  assert.equal(entriesOf.length, doc.scenes.length);
  entriesOf.forEach((e, i) => {
    assert.ok(e.focal >= 0 && e.focal < doc.scenes[i].dur, `focal entry of scene ${i}`);
    assert.ok(e.secondary.every((/** @type {number} */ t) => t >= 0 && t < doc.scenes[i].dur));
  });
});
