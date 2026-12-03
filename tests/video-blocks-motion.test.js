// @ts-check
// EP-30.15 RF2: every block of batch 1 has a hold and a short exit, pops overshoot, and nothing is frozen for long.
const test = require("node:test");
const assert = require("node:assert/strict");
const { renderBlock, BLOCK_TYPES } = require("../ui/server/services/video-blocks");
const { validateMotion, extractPids } = require("../ui/server/services/motion-schema.service");
const { getProfile } = require("../ui/server/services/video-style-profiles.service");
const { compileScenes } = require("../ui/server/services/video-scenes-compile.service");
const { FIRST_VIDEO } = require("./helpers/first-video");

const profile = getProfile("editorial");
const SAMPLES = {
  "kinetic-caption": { type: "kinetic-caption", props: { text: "um video por dia", accentWords: ["dia"] } },
  "step-number": { type: "step-number", props: { number: "01" } },
  chip: { type: "chip", props: { title: "HyperFrames", command: "npx skills add heygen-com/hyperframes" } },
  "prompt-typewriter": { type: "prompt-typewriter", props: { text: "Analisa o meu nicho e escreve os roteiros da semana", tags: ["nicho", "roteiros"] } },
  "cta-comment": { type: "cta-comment", props: { keyword: "maquina", reward: "prompt + passo a passo" } },
};
const ctx = (over = {}) => ({ profile, background: "bg-b", t0: 4000, dur: 4000, prefix: "s2b0", size: { w: 1080, h: 1920 }, role: "focal", ...over });
const presence = (/** @type {any} */ out, /** @type {string} */ prefix = "s2b0") => out.tracks.find((/** @type {any} */ t) => t.target === prefix);

test("RF2: each block has a presence track on its slot wrapper, with a hold that grows and a short exit", () => {
  assert.deepEqual(Object.keys(SAMPLES).sort(), [...BLOCK_TYPES].sort());
  for (const [type, block] of Object.entries(SAMPLES)) {
    const c = ctx();
    const out = renderBlock(block, c);
    const t = presence(out);
    assert.ok(t, `${type} has a presence track`);
    assert.ok(out.html.includes(`data-pid="s2b0" data-role="focal"`), type);
    const [start, hold, exit] = t.keys;
    assert.equal(start.t, c.t0);
    assert.equal(exit.t, c.t0 + c.dur, `${type}: the exit ends with the scene`);
    assert.ok(exit.t - hold.t >= 120 && exit.t - hold.t <= 200, `${type}: exit lasts ${exit.t - hold.t} ms`);
    assert.equal(exit.props.opacity, 0);
    assert.equal(hold.props.opacity, 1);
    const scale = (/** @type {any} */ k) => Number(/scale\(([\d.]+)\)/.exec(k.props.transform)?.[1]);
    assert.ok(scale(hold) - scale(start) >= 0.01 && scale(hold) - scale(start) <= 0.0401, `${type}: hold scale ${scale(start)} to ${scale(hold)}`);
    const r = validateMotion({ schema: "motion@1", duration: c.t0 + c.dur, fps: 30, loop: false, size: c.size, tracks: out.tracks }, { pids: [...extractPids(out.html)] });
    assert.deepEqual(r, { ok: true, errors: [], warnings: [] }, type);
  }
});

test("RF2: a secondary block breathes less than the focal one, and exit:false (a cut) removes the exit", () => {
  const block = SAMPLES.chip;
  const hold = (/** @type {any} */ out) => Number(/scale\(([\d.]+)\)/.exec(presence(out).keys[1].props.transform)?.[1]);
  assert.ok(hold(renderBlock(block, ctx({ role: "focal" }))) > hold(renderBlock(block, ctx({ role: "secondary" }))));
  const cut = presence(renderBlock(block, ctx({ exit: false })));
  assert.equal(cut.keys.length, 2);
  assert.equal(cut.keys[1].t, 8000, "the hold runs to the end of the scene");
  assert.equal(presence(renderBlock(block, ctx({ dur: 700 }))).keys.length, 2, "a very short scene has no exit");
});

test("RF2: pop entries overshoot with cubic-bezier(0.34, 1.56, 0.64, 1), which the validator accepts", () => {
  const pops = [["step-number", "s2b0-num"], ["cta-comment", "s2b0-pill"], ["prompt-typewriter", "s2b0-t0"]];
  for (const [type, target] of pops) {
    const t = renderBlock(/** @type {any} */ (SAMPLES)[type], ctx()).tracks.find((/** @type {any} */ x) => x.target === target);
    assert.equal(t.keys[1].ease, "cubic-bezier(0.34, 1.56, 0.64, 1)", type);
  }
});

test("block text never goes below the floor: 44 px absolute, 56 body, 64 caption", () => {
  for (const block of Object.values(SAMPLES)) {
    const out = renderBlock(block, ctx());
    const floor = { label: 44, body: 56, caption: 64 };
    for (const b of out.boxes) assert.ok(b.fontPx >= /** @type {any} */ (floor)[b.kind], `${block.type} ${b.pid}: ${b.fontPx} px`);
    for (const m of out.html.matchAll(/font-size:(\d+)px/g)) assert.ok(Number(m[1]) >= 44, `${block.type}: font-size ${m[1]}px in the html`);
  }
});

test("a small frame scales the text but keeps it at the floor of its own size", () => {
  const out = renderBlock(SAMPLES["kinetic-caption"], ctx({ size: { w: 540, h: 960 } }));
  assert.equal(out.boxes[0].fontPx, 72, "fontPx is normalised to 1080 wide");
});

test("CP-01 (structure): in the first video every block holds from the scene start to 200 ms before its end", () => {
  const out = compileScenes(FIRST_VIDEO);
  const tracks = /** @type {any[]} */ (/** @type {any} */ (out.motion).tracks);
  let start = 0;
  FIRST_VIDEO.scenes.forEach((s, i) => {
    const holds = tracks.filter((t) => t.target.startsWith(`s${i}b`) && /^s\d+b\d+$/.test(t.target));
    assert.equal(holds.length, s.blocks.length, `${s.id}: one hold per block`);
    for (const h of holds) {
      assert.equal(h.keys[0].t, start, `${s.id} ${h.target}: the hold starts with the scene`);
      assert.ok(h.keys[1].t - h.keys[0].t >= s.dur - 200, `${s.id} ${h.target}: the hold covers the scene`);
    }
    start += s.dur;
  });
});
