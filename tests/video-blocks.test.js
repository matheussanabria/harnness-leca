// @ts-check
// EP-30.03: animated blocks, lot 1. Pure output checks; the real-browser layout check is in video-blocks-layout.test.js.
const test = require("node:test");
const assert = require("node:assert/strict");
const { renderBlock, BLOCK_TYPES, BlockError } = require("../ui/server/services/video-blocks");
const { validateMotion, extractPids } = require("../ui/server/services/motion-schema.service");
const { BLOCK_TYPES: SCHEMA_TYPES } = require("../ui/server/services/video-scenes-schema.service");
const { getProfile } = require("../ui/server/services/video-style-profiles.service");

const profile = getProfile("editorial");
const ctx = (over = {}) => ({ profile, background: "bg-b", t0: 4000, dur: 4000, prefix: "s2b0", size: { w: 1080, h: 1920 }, ...over });

/** One valid example per block type. @type {Record<string, { type: string, props: Record<string, unknown> }>} */
const SAMPLES = {
  "kinetic-caption": { type: "kinetic-caption", props: { text: "um video por dia", accentWords: ["dia"] } },
  "step-number": { type: "step-number", props: { number: "01" } },
  chip: { type: "chip", props: { title: "HyperFrames", command: "npx skills add heygen-com/hyperframes" } },
  "prompt-typewriter": { type: "prompt-typewriter", props: { text: "Analisa o meu nicho e escreve os roteiros da semana", tags: ["nicho", "roteiros", "7 videos"] } },
  "cta-comment": { type: "cta-comment", props: { keyword: "maquina", reward: "prompt + passo a passo" } },
};

/** @param {{ tracks: object[], html: string }} out @param {any} c */
function motionOf(out, c) {
  return { schema: "motion@1", duration: c.t0 + c.dur, fps: 30, loop: false, size: c.size, tracks: out.tracks };
}

test("the registry and the scene validator agree on the block types", () => {
  assert.deepEqual([...BLOCK_TYPES].sort(), [...SCHEMA_TYPES].sort());
  assert.deepEqual(Object.keys(SAMPLES).sort(), [...BLOCK_TYPES].sort());
});

test("CP-10: each block gives html and tracks that pass the motion@1 validator with no orphan track", () => {
  for (const [type, block] of Object.entries(SAMPLES)) {
    const c = ctx();
    const out = renderBlock(block, c);
    const r = validateMotion(motionOf(out, c), { pids: [...extractPids(out.html)] });
    assert.deepEqual(r, { ok: true, errors: [], warnings: [] }, type);
    assert.ok(out.tracks.length >= 1 && out.trackCount === out.tracks.length, type);
    assert.ok(out.fits, `${type} needs ${out.minDuration} ms`);
    for (const t of out.tracks) assert.ok(t.keys.every(/** @param {any} k */ (k) => k.t >= c.t0 && k.t <= c.t0 + c.dur), `${type} keys stay inside the scene`);
  }
});

test("CP-11: the same block and props give identical output, and the pids carry the prefix", () => {
  for (const block of Object.values(SAMPLES)) {
    const a = JSON.stringify(renderBlock(block, ctx()));
    assert.equal(a, JSON.stringify(renderBlock(structuredClone(block), ctx())));
    const out = renderBlock(block, ctx({ prefix: "s9b3" }));
    assert.ok([...extractPids(out.html)].every((p) => p.startsWith("s9b3")));
  }
});

test("CP-12: a caption of 5 words in 2000 ms starts each word at an equal multiple of the scene length", () => {
  const c = ctx({ t0: 1000, dur: 2000 });
  const out = renderBlock({ type: "kinetic-caption", props: { text: "um dois tres quatro cinco" } }, c);
  // Word tracks only: since EP-30.15 each block also has one presence track (hold and exit) on its slot wrapper.
  const wordStarts = (/** @type {{ tracks: any[] }} */ o) => o.tracks.filter((t) => /-w\d+$/.test(t.target)).map((t) => t.keys[0].t - c.t0);
  assert.deepEqual(wordStarts(out), [0, 400, 800, 1200, 1600]);
  const timed = renderBlock({ type: "kinetic-caption", props: { text: "a b c", wordTimes: [100, 500, 900] } }, c);
  assert.deepEqual(wordStarts(timed), [100, 500, 900]);
  assert.throws(() => renderBlock({ type: "kinetic-caption", props: { text: "a b c", wordTimes: [100, 50, 900] } }, c), BlockError);
  assert.throws(() => renderBlock({ type: "kinetic-caption", props: { text: "a b c", wordTimes: [100, 500] } }, c), BlockError);
});

test("CP-13: a text with markup comes out escaped, with no new element", () => {
  const evil = "<img src=x onerror=alert(1)> & \"q\"";
  for (const [type, props] of [["kinetic-caption", { text: evil }], ["chip", { title: evil, command: evil, label: "<b>&" }], ["prompt-typewriter", { text: evil, tags: ["<b>&"] }], ["cta-comment", { keyword: "<b>x</b>", lead: "<i>&", reward: "<u>&" }]]) {
    const out = renderBlock({ type, props }, ctx());
    assert.ok(!/<img|<b>/.test(out.html), type);
    assert.ok(out.html.includes("&lt;") && out.html.includes("&amp;"), type);
  }
});

test("typing: each prompt line grows one character at a time with step-end easing", () => {
  const out = renderBlock({ type: "prompt-typewriter", props: { text: "abc def" } }, ctx());
  const line = out.tracks.find((t) => t.target === "s2b0-l0");
  assert.ok(line);
  assert.deepEqual(line.keys.map(/** @param {any} k */ (k) => k.props.width), ["0ch", "1ch", "2ch", "3ch", "4ch", "5ch", "6ch", "7ch"]);
  assert.ok(line.keys.slice(1).every(/** @param {any} k */ (k) => k.ease === "step-end"));
});

test("a scene shorter than the block needs is reported through fits, not an error", () => {
  const out = renderBlock(SAMPLES["cta-comment"], ctx({ dur: 1200 }));
  assert.equal(out.fits, false);
  assert.ok(out.minDuration > 1200);
});

test("bad input: unknown type, missing required prop, too much text, bad context", () => {
  assert.throws(() => renderBlock({ type: "confetti", props: {} }, ctx()), (e) => e instanceof BlockError && e.code === "block_type_unknown");
  assert.throws(() => renderBlock({ type: "chip", props: {} }, ctx()), (e) => e instanceof BlockError && e.path === "props.title");
  assert.throws(() => renderBlock({ type: "step-number", props: { number: "12345" } }, ctx()), (e) => e instanceof BlockError && e.code === "prop_too_long");
  assert.throws(() => renderBlock({ type: "prompt-typewriter", props: { text: "x".repeat(200) } }, ctx()), BlockError);
  assert.throws(() => renderBlock(SAMPLES.chip, ctx({ prefix: "Bad Prefix" })), (e) => e instanceof BlockError && e.code === "ctx_invalid");
  assert.throws(() => renderBlock(SAMPLES.chip, ctx({ background: "bg-z" })), (e) => e instanceof BlockError && e.code === "ctx_invalid");
});

test("a numeric step number is padded to two digits, and the frame size scales the text", () => {
  assert.ok(renderBlock({ type: "step-number", props: { number: 3 } }, ctx()).html.includes(">03<"));
  const big = renderBlock(SAMPLES["kinetic-caption"], ctx());
  const small = renderBlock(SAMPLES["kinetic-caption"], ctx({ size: { w: 540, h: 960 } }));
  const fs = (/** @type {string} */ h) => Number(/font-size:(\d+)px/.exec(h)?.[1]);
  assert.equal(fs(big.html), 2 * fs(small.html));
});
