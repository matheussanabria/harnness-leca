// @ts-check
// EP-30.15 RF4: structural lint L1 to L7 over the estimated text boxes of a compiled scene document.
const test = require("node:test");
const assert = require("node:assert/strict");
const { lintStructure } = require("../ui/server/services/video-lint-structure.service");
const { compileScenes } = require("../ui/server/services/video-scenes-compile.service");
const { getProfile } = require("../ui/server/services/video-style-profiles.service");
const { renderBlock } = require("../ui/server/services/video-blocks");
const { FIRST_VIDEO } = require("./helpers/first-video");
const { sampleScenes } = require("./helpers/video-scenes-sample");

const profile = getProfile("editorial");
const size = { w: 1080, h: 1920 };
/** @param {Partial<{ pid: string, kind: string, fontPx: number, text: string, x: number, y: number, w: number, h: number }>} [over] */
const box = (over = {}) => ({ pid: "s0b0", kind: "caption", fontPx: 72, text: "um dois", x: 200, y: 1200, w: 600, h: 100, ...over });
/** @param {object[]} blocks @param {Partial<{ path: string, dur: number }>} [over] */
const scene = (blocks, over = {}) => ({ path: "scenes[0]", dur: 4000, blocks, ...over });
const focal = (/** @type {object[]} */ boxes) => ({ type: "kinetic-caption", role: "focal", boxes });
const second = (/** @type {object[]} */ boxes) => ({ type: "chip", role: "secondary", boxes });
const lint = (/** @type {any[]} */ scenes) => lintStructure({ profile, size, scenes });
const codes = (/** @type {any[]} */ list) => list.map((i) => i.code);

test("CP-02: every scene of the first video passes L1 to L7 with no error and no warning", () => {
  const out = compileScenes(FIRST_VIDEO);
  assert.deepEqual([out.errors, out.warnings], [[], []]);
});

test("CP-02: the smallest font of the first video is at or above the 44 px absolute floor", () => {
  const sizes = [];
  FIRST_VIDEO.scenes.forEach((s, i) => s.blocks.forEach((b, j) => {
    const c = { profile, background: s.background, t0: 0, dur: s.dur, prefix: `s${i}b${j}`, size };
    sizes.push(...renderBlock(b, c).boxes.map((x) => x.fontPx));
  }));
  assert.ok(Math.min(...sizes) >= 44, `smallest ${Math.min(...sizes)}`);
});

test("L1: a scene needs exactly one focal block", () => {
  assert.deepEqual(codes(lint([scene([second([box()])])]).errors), ["focal_missing"]);
  assert.deepEqual(codes(lint([scene([focal([box()]), focal([box({ pid: "s0b1", y: 400 })])])]).errors), ["focal_multiple"]);
  assert.deepEqual(lint([scene([focal([box()]), second([box({ pid: "s0b1", y: 400 })])])]).errors, []);
});

test("L2: a font below the floor of its kind is an error with the block path", () => {
  const out = lint([scene([focal([box({ fontPx: 60 })]), second([box({ pid: "s0b1", kind: "label", fontPx: 43, y: 400 })])])]);
  assert.deepEqual(out.errors.map((e) => [e.path, e.code]), [["scenes[0].blocks[0]", "font_below_floor"], ["scenes[0].blocks[1]", "font_below_floor"]]);
  assert.deepEqual(lint([scene([focal([box({ fontPx: 64 }), box({ pid: "x", kind: "body", fontPx: 56, y: 400 }), box({ pid: "y", kind: "label", fontPx: 44, y: 600 })])])]).errors, []);
});

test("L3: text in the top or bottom zone of the Reels interface, or in the side margin, is an error", () => {
  const at = (/** @type {object} */ over) => codes(lint([scene([focal([box(over)])])]).errors);
  assert.deepEqual(at({ y: 1344, h: 346 }), ["text_in_safe_area"], "the old caption band (y 1344 to 1690) is now inside the bottom zone");
  assert.deepEqual(at({ y: 100 }), ["text_in_safe_area"]);
  assert.deepEqual(at({ x: 20 }), ["text_in_safe_area"]);
  assert.deepEqual(at({ x: 500, w: 600 }), ["text_in_safe_area"]);
  assert.deepEqual(at({ y: 1340, h: 108 }), [], "8 px of tolerance at the bottom edge (1440 + 8)");
  assert.deepEqual(at({ y: 212 }), [], "8 px of tolerance at the top edge (220 - 8)");
});

test("L4, L5, L7: overlapping boxes, a dense scene and a scene too short to read are warnings", () => {
  const overlapping = lint([scene([focal([box()]), second([box({ pid: "s0b1", y: 1220 })])])]);
  assert.deepEqual([overlapping.errors, codes(overlapping.warnings)], [[], ["text_overlap"]]);
  const many = Array.from({ length: 5 }, (_, i) => second([box({ pid: `s0b${i + 1}`, y: 300 + i * 150, h: 100 })]));
  assert.ok(codes(lint([scene([focal([box()]), ...many])]).warnings).includes("scene_dense"));
  const words = Array.from({ length: 20 }, (_, i) => `p${i}`).join(" ");
  const short = lint([scene([focal([box({ text: words })])], { dur: 3000 })]);
  assert.deepEqual(codes(short.warnings), ["scene_too_short_to_read"]);
  assert.deepEqual(lint([scene([focal([box({ text: words })])], { dur: 7000 })]).warnings, []);
});

test("L6: the same recipe in three scenes in a row is a warning on the third", () => {
  const s = (/** @type {number} */ i, /** @type {string} */ type) => ({ path: `scenes[${i}]`, dur: 4000, blocks: [{ type, role: "focal", boxes: [box()] }] });
  assert.deepEqual(lint([s(0, "chip"), s(1, "chip"), s(2, "chip"), s(3, "chip")]).warnings.map((w) => w.path), ["scenes[2]", "scenes[3]"]);
  assert.deepEqual(lint([s(0, "chip"), s(1, "chip"), s(2, "kinetic-caption"), s(3, "chip")]).warnings, []);
});

test("the compiler returns the lint error with the scene and block path, and compiles warnings through", () => {
  const long = "Analisa o meu nicho e escreve os roteiros de sete videos da semana pra eu revisar agora mesmo ok";
  const tags = ["aaaaaaaaaaaaaaaaaaaaaaaa", "bbbbbbbbbbbbbbbbbbbbbbbb", "cccccccccccccccccccccccc", "dddddddddddddddddddddddd"];
  const d = sampleScenes({ format: "1:1", scenes: [{ id: "a", dur: 6000, background: "bg-a", blocks: [{ type: "prompt-typewriter", props: { text: long, tags } }] }] });
  const out = compileScenes(d);
  assert.equal(out.ok, false);
  assert.ok(out.errors.length > 0 && out.errors.every((e) => e.path === "scenes[0].blocks[0]" && e.code === "text_in_safe_area"), JSON.stringify(out.errors));
  const repeated = sampleScenes({ scenes: [0, 1, 2].map((i) => ({ id: `c${i}`, dur: 4000, background: "bg-a", blocks: [{ type: "kinetic-caption", props: { text: "uma ideia so" } }] })) });
  const ok = compileScenes(repeated);
  assert.equal(ok.ok, true);
  assert.deepEqual(ok.warnings.map((w) => [w.path, w.code]), [["scenes[2]", "recipe_repeated"]]);
});

test("CP-05: the lint is pure and the compiled document is identical when compiled twice", () => {
  const a = lint([scene([focal([box({ y: 100 })])])]);
  assert.deepEqual(a, lint([scene([focal([box({ y: 100 })])])]));
  assert.equal(JSON.stringify(compileScenes(FIRST_VIDEO)), JSON.stringify(compileScenes(structuredClone(FIRST_VIDEO))));
});

test("L5: decorative blocks without text (bar, cards) are not counted as blocks of the scene", () => {
  const deco = Array.from({ length: 4 }, (_, i) => ({ type: "bar", role: "secondary", boxes: [] }));
  const texts = Array.from({ length: 3 }, (_, i) => second([box({ pid: `s0b${i + 1}`, y: 300 + i * 200, h: 100 })]));
  assert.ok(!codes(lint([scene([focal([box()]), ...texts, ...deco])]).warnings).includes("scene_dense"), "4 text blocks plus 4 decorative ones: still within the guide");
  const five = Array.from({ length: 4 }, (_, i) => second([box({ pid: `s0b${i + 1}`, y: 300 + i * 150, h: 100 })]));
  const dense = lint([scene([focal([box()]), ...five, ...deco])]).warnings.find((w) => w.code === "scene_dense");
  assert.ok(dense && /5 blocks with text/.test(dense.message), JSON.stringify(dense));
});
