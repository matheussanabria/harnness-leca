// @ts-check
// EP-30.01: pure validator for the video-scenes@1 format (ADR-023).
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateScenes, BLOCK_TYPES } = require("../ui/server/services/video-scenes-schema.service");

/** @param {string} id @param {object} [over] */
function scene(id, over = {}) {
  return {
    id, dur: 4000, background: "bg-a", transition_in: "cut",
    blocks: [{ type: "kinetic-caption", props: { text: "um video por dia", accentWords: ["dia"] } }],
    ...over,
  };
}

/** @param {object} [over] */
function doc(over = {}) {
  return {
    schema: "video-scenes@1", title: "Como o harness cria videos", format: "9:16", fps: 30, style: "editorial",
    scenes: ["s1", "s2", "s3", "s4", "s5", "s6"].map((id) => scene(id)),
    ...over,
  };
}

/** @param {{ errors: { code: string, path: string }[] }} r */
const codes = (r) => r.errors.map((e) => e.code);

test("CP-01: six valid scenes pass and the total duration is returned", () => {
  const r = validateScenes(doc());
  assert.deepEqual(r.errors, []);
  assert.equal(r.ok, true);
  assert.equal(r.totalDuration, 24000);
});

test("CP-02: an unknown block type is rejected with the path of the type", () => {
  const d = doc();
  d.scenes[1].blocks = [{ type: "confetti", props: {} }];
  const r = validateScenes(d);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors.map((e) => e.path), ["scenes[1].blocks[0].type"]);
  assert.deepEqual(codes(r), ["block_type_unknown"]);
  assert.ok(BLOCK_TYPES.has("chip"));
});

test("CP-03: a total above 60000 ms is rejected with the total and the limit", () => {
  const d = doc({ scenes: Array.from({ length: 7 }, (_, i) => scene(`s${i}`, { dur: 9000 })) });
  const r = validateScenes(d);
  assert.equal(r.ok, false);
  assert.equal(r.totalDuration, 63000);
  const e = r.errors.find((x) => x.code === "total_too_long");
  assert.ok(e && e.message.includes("63000") && e.message.includes("60000"));
});

test("CP-04: markup, links and script in a text are rejected", () => {
  for (const text of ["<script>alert(1)</script>", "veja http://x.com", "https://x.com", "javascript:void(0)", "<img onerror=x>"]) {
    const d = doc();
    d.scenes[0].blocks = [{ type: "chip", props: { text } }];
    const r = validateScenes(d);
    assert.deepEqual(codes(r), ["text_unsafe"], text);
    assert.equal(r.errors[0].path, "scenes[0].blocks[0].props.text");
  }
  assert.deepEqual(codes(validateScenes(doc({ title: "<b>oi</b>" }))), ["text_unsafe"]);
});

test("CP-05: two scenes with the same id are rejected on the second", () => {
  const r = validateScenes(doc({ scenes: [scene("a"), scene("a")] }));
  assert.deepEqual(codes(r), ["scene_id_duplicate"]);
  assert.equal(r.errors[0].path, "scenes[1].id");
});

test("a scene shorter than 1000 ms or longer than 10000 ms is rejected", () => {
  assert.deepEqual(codes(validateScenes(doc({ scenes: [scene("a", { dur: 999 })] }))), ["scene_dur_invalid"]);
  assert.deepEqual(codes(validateScenes(doc({ scenes: [scene("a", { dur: 10001 })] }))), ["scene_dur_invalid"]);
});

test("header fields: schema, format, fps, style, title", () => {
  const r = validateScenes({ schema: "x", title: "", format: "4:3", fps: 25, style: "Bad Style", scenes: [scene("a")] });
  assert.deepEqual(codes(r).sort(), ["format_invalid", "fps_invalid", "schema_mismatch", "style_invalid", "title_invalid"]);
});

test("list limits: more than 40 scenes, empty scenes, more than 6 blocks", () => {
  assert.deepEqual(codes(validateScenes(doc({ scenes: [] }))), ["scenes_invalid"]);
  assert.deepEqual(codes(validateScenes(doc({ scenes: Array.from({ length: 41 }, (_, i) => scene(`s${i}`, { dur: 1000 })) }))), ["scenes_invalid"]);
  const block = { type: "chip", props: { text: "a" } };
  assert.deepEqual(codes(validateScenes(doc({ scenes: [scene("a", { blocks: Array(7).fill(block) })] }))), ["blocks_invalid"]);
  assert.deepEqual(codes(validateScenes(doc({ scenes: [scene("a", { blocks: [] })] }))), ["blocks_invalid"]);
});

test("text limits: 120 characters pass, 121 fail", () => {
  const mk = (n) => doc({ scenes: [scene("a", { blocks: [{ type: "chip", props: { text: "a".repeat(n) } }] })] });
  assert.equal(validateScenes(mk(120)).ok, true);
  assert.deepEqual(codes(validateScenes(mk(121))), ["text_too_long"]);
});

test("props: nested objects are rejected, short lists of text are accepted", () => {
  const d = doc();
  d.scenes[0].blocks = [{ type: "prompt-typewriter", props: { text: "ola", tags: ["nicho", "roteiros"], nested: { a: 1 } } }];
  const r = validateScenes(d);
  assert.deepEqual(r.errors.map((e) => e.path), ["scenes[0].blocks[0].props.nested"]);
});

test("transition_in other than cut is rejected; it may be omitted", () => {
  assert.deepEqual(codes(validateScenes(doc({ scenes: [scene("a", { transition_in: "whip-pan" })] }))), ["transition_unknown"]);
  const s = scene("a");
  delete s.transition_in;
  assert.equal(validateScenes(doc({ scenes: [s] })).ok, true);
});

test("sfx cues are stored: a time inside the scene passes, outside fails", () => {
  const ok = scene("a", { sfx: [{ t: 0, cue: "pop" }, { t: 4000, cue: "whoosh" }] });
  assert.equal(validateScenes(doc({ scenes: [ok] })).ok, true);
  const bad = scene("a", { sfx: [{ t: 4001, cue: "pop" }, { t: 100, cue: "Pop Pop" }] });
  assert.deepEqual(codes(validateScenes(doc({ scenes: [bad] }))), ["sfx_time_invalid", "sfx_cue_invalid"]);
});

test("style tokens are checked only when a profile is given (30.02 hook)", () => {
  const d = doc({ scenes: [scene("a", { background: "bg-z" })] });
  assert.equal(validateScenes(d).ok, true);
  const r = validateScenes(d, { tokens: ["bg-a", "bg-b", "bg-c"] });
  assert.deepEqual(codes(r), ["background_unknown"]);
  assert.ok(r.errors[0].message.includes("bg-z"));
});

test("a non-object document and a document above 64 KB are rejected", () => {
  assert.deepEqual(codes(validateScenes(null)), ["doc_invalid"]);
  assert.deepEqual(codes(validateScenes([])), ["doc_invalid"]);
  const big = doc({ extra: "x".repeat(70000) });
  assert.ok(codes(validateScenes(big)).includes("doc_too_large"));
});
