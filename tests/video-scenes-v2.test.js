// @ts-check
// EP-30.17 (F3a): video-scenes@2 validator (CP-02) and compiler on the 20 s benchmark (CP-03 structural part):
// texts come from the approved script, one focal per scene, recipes and transitions from closed lists, the grammar.
const test = require("node:test");
const assert = require("node:assert/strict");
const { benchmark, retitleApproval } = require("./helpers/benchmark-v2");
const { validateScenesV2 } = require("../ui/server/services/video-scenes-schema-v2.service");
const { compileScenesV2 } = require("../ui/server/services/video-scenes-compile-v2.service");
const { validateMotion, extractPids } = require("../ui/server/services/motion-schema.service");
const { validateLinesV2, hashLinesV2 } = require("../ui/server/services/video-script-v2.service");

const TOKENS = ["bg-a", "bg-b", "bg-c"];
const fresh = () => benchmark();
/** @param {(doc: any) => void} edit @returns {{ path: string, code: string }[]} */
function errorsAfter(edit) {
  const { script, doc } = fresh();
  edit(doc);
  return validateScenesV2(doc, { tokens: TOKENS, script }).errors;
}
/** @param {{ path: string, code: string }[]} errors @param {string} path @param {string} code */
const has = (errors, path, code) => assert.ok(errors.some((e) => e.path === path && e.code === code), `${path} ${code} not in ${JSON.stringify(errors)}`);

test("the benchmark @2 document is valid against its approved script", () => {
  const { script, doc } = fresh();
  assert.deepEqual(validateScenesV2(doc, { tokens: TOKENS, script }).errors, []);
});

test("CP-02: a different script_hash is refused", () => {
  has(errorsAfter((d) => { d.script_hash = "ffffffffffff"; }), "script_hash", "script_hash_mismatch");
  has(errorsAfter((d) => { delete d.script_hash; }), "script_hash", "script_hash_invalid");
});

test("CP-02: two focal blocks, or none, are refused with the scene path", () => {
  has(errorsAfter((d) => { d.scenes[0].blocks[0].role = "focal"; }), "scenes[0].blocks", "focal_multiple");
  has(errorsAfter((d) => { d.scenes[1].blocks[1].role = "secondary"; }), "scenes[1].blocks", "focal_missing");
});

test("CP-02: free text in a text block is refused; a short label of role label is allowed", () => {
  has(errorsAfter((d) => { d.scenes[0].blocks[0].props.text = "texto inventado"; }), "scenes[0].blocks[0].props.text", "free_text");
  has(errorsAfter((d) => { delete d.scenes[0].blocks[3].screen; }), "scenes[0].blocks[3].screen", "screen_required");
  has(errorsAfter((d) => { d.scenes[0].blocks[3].screen = 9; }), "scenes[0].blocks[3].screen", "screen_unknown");
  has(errorsAfter((d) => { d.scenes[2].blocks[6].props.text = "um rótulo comprido demais para caber"; }), "scenes[2].blocks[6].props.text", "text_too_long");
  has(errorsAfter((d) => { d.scenes[2].blocks[2].screen = 0; }), "scenes[2].blocks[2].screen", "screen_not_allowed");
});

test("CP-02: intent, layout, slot, transition, recipes and block types come from closed lists", () => {
  has(errorsAfter((d) => { d.scenes[0].intent = "surprise"; }), "scenes[0].intent", "intent_invalid");
  has(errorsAfter((d) => { d.scenes[0].intent = "cta"; }), "scenes[0].intent", "intent_mismatch");
  has(errorsAfter((d) => { d.scenes[0].layout = "free-form"; }), "scenes[0].layout", "layout_unknown");
  has(errorsAfter((d) => { d.scenes[0].blocks[0].slot = "card"; }), "scenes[0].blocks[0].slot", "slot_unknown");
  has(errorsAfter((d) => { d.scenes[1].transition_in = "dissolve"; }), "scenes[1].transition_in", "transition_unknown");
  has(errorsAfter((d) => { d.scenes[0].motion.primary = "spin"; }), "scenes[0].motion.primary", "recipe_unknown");
  has(errorsAfter((d) => { d.scenes[0].motion.secondary = ["stagger-up", "count-up"]; }), "scenes[0].motion.secondary[1]", "recipe_unknown");
  has(errorsAfter((d) => { d.scenes[0].motion.hold = "wobble"; }), "scenes[0].motion.hold", "recipe_unknown");
  has(errorsAfter((d) => { d.scenes[0].blocks[0].type = "kinetic-caption"; }), "scenes[0].blocks[0].type", "block_type_unknown");
  has(errorsAfter((d) => { d.scenes[2].blocks[5].props.after = "lunch"; }), "scenes[2].blocks[5].props.after", "moment_unknown");
  has(errorsAfter((d) => { d.format = "16:9"; }), "scenes[0].layout", "format_unsupported");
});

test("sfx accepts ms and anchors (focal-in, secondary-in:<n>, word:<i>) and refuses anything else", () => {
  const { script, doc } = fresh();
  doc.scenes[0].sfx = [{ name: "pop", at: "focal-in" }, { name: "tick", at: "secondary-in:2" }, { name: "whoosh", at: "word:3" }, { name: "hit", at: 1200 }];
  assert.deepEqual(validateScenesV2(doc, { tokens: TOKENS, script }).errors, []);
  has(errorsAfter((d) => { d.scenes[0].sfx = [{ name: "pop", at: "focal-out" }]; }), "scenes[0].sfx[0].at", "sfx_time_invalid");
  has(errorsAfter((d) => { d.scenes[0].sfx = [{ name: "pop", at: 9000 }]; }), "scenes[0].sfx[0].at", "sfx_time_invalid");
});

test("dur is optional: without it the scene takes the reading time of its approved narration", () => {
  const { script, doc } = fresh();
  delete doc.scenes[4].dur;
  const out = compileScenesV2(doc, { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  assert.equal(/** @type {any} */ (out.motion).duration, 16500 + 3600);
});

test("CP-03 (structure): the benchmark compiles to valid motion@1 within budget, with 6+ distinct recipes and no primary 3 times in a row", () => {
  const { script, doc } = fresh();
  const out = compileScenesV2(doc, { script });
  assert.equal(out.ok, true, JSON.stringify(out.errors));
  const motion = /** @type {any} */ (out.motion);
  assert.equal(motion.duration, 20000);
  assert.equal(validateMotion(motion, { pids: [...extractPids(/** @type {string} */ (out.html))] }).ok, true);
  const stats = /** @type {any} */ (out.stats);
  assert.ok(stats.tracks <= 200 && stats.bytes <= 65536, JSON.stringify(stats));
  const motionRecipes = Object.keys(stats.recipes).filter((r) => !["parallax-bg", "grid-scroll", "camera-drift"].includes(r));
  assert.ok(motionRecipes.length >= 6, motionRecipes.join(", "));
  assert.ok(!out.warnings.some((w) => w.code === "primary_repeated"));
  for (const text of ["Quanto", "uma frase.", "2 min", "um toque.", "HARNESS", "o passo a passo"]) assert.ok(/** @type {string} */ (out.html).includes(text), text);
  const eases = new Set(motion.tracks.flatMap((/** @type {any} */ t) => t.keys.map((/** @type {any} */ k) => k.ease)).filter((/** @type {any} */ e) => e && e.startsWith("cubic")));
  assert.ok(eases.size <= 3, [...eases].join(" "));
});

test("the same document always compiles to the same bytes", () => {
  const a = compileScenesV2(fresh().doc, { script: fresh().script });
  const b = compileScenesV2(fresh().doc, { script: fresh().script });
  assert.equal(JSON.stringify(a.motion), JSON.stringify(b.motion));
  assert.equal(a.html, b.html);
});

test("a recipe the focal block cannot perform, and a layout that overflows, fail naming the scene", () => {
  const { script, doc } = fresh();
  doc.scenes[1].motion.primary = "count-up";
  let out = compileScenesV2(doc, { script });
  assert.equal(out.ok, false);
  assert.ok(out.errors.some((e) => e.path === "scenes[1].motion.primary" && e.code === "recipe_not_supported"), JSON.stringify(out.errors));
  const two = fresh();
  two.doc.scenes[2].blocks.splice(5, 0, { type: "scene-cards", role: "secondary", slot: "strip", props: { count: 4 } });
  out = compileScenesV2(two.doc, { script: two.script });
  assert.ok(out.errors.some((e) => e.path === "scenes[2].layout" && e.code === "layout_overflow"), JSON.stringify(out.errors));
});

test("a video over the track budget fails naming the first scene that passes it", () => {
  const { script, doc } = fresh();
  const scenes = [];
  for (let k = 0; k < 14; k++) scenes.push({ ...structuredClone(doc.scenes[2]), id: `roteiro-${k}`, dur: 4000 });
  const line = script.lines[2];
  const big = { ...script, lines: scenes.map((s) => ({ ...line, id: s.id })) };
  const out = compileScenesV2({ ...doc, scenes }, { script: big });
  assert.equal(out.ok, false);
  const err = out.errors.find((e) => e.code === "track_budget");
  assert.ok(err, JSON.stringify(out.errors));
  assert.match(/** @type {any} */ (err).message, /scene \d+ \("roteiro-\d+"\) is the first to pass it/);
});

test("a prop value named like an inherited object key never breaks the compile (font __proto__ and constructor)", () => {
  for (const font of ["__proto__", "constructor", "toString"]) {
    const { script, doc } = fresh();
    doc.scenes[2].blocks[5].props.font = font;
    const out = compileScenesV2(doc, { script });
    assert.equal(out.ok, true, `font ${font}: ${JSON.stringify(out.errors)}`);
  }
});

test("a scene without dur counts its reading time in the 60 s total and in the sfx range", () => {
  const { script, doc } = fresh();
  // scene 4 has 8 words: 3600 ms, so a cue at 9000 ms is out of range (it used to pass against a 10 s default)
  delete doc.scenes[4].dur;
  doc.scenes[4].sfx = [{ name: "pop", at: 3600 }];
  assert.deepEqual(validateScenesV2(doc, { tokens: TOKENS, script }).errors, []);
  doc.scenes[4].sfx = [{ name: "pop", at: 9000 }];
  has(validateScenesV2(doc, { tokens: TOKENS, script }).errors, "scenes[4].sfx[0].at", "sfx_time_invalid");
  // seven long narrations without dur: 7 x 10 s is above the 60 s limit, and the error says so
  const words = Array.from({ length: 30 }, (_, i) => `palavra${"abcdefghij"[i % 10]}`).join(" ");
  const lines = validateLinesV2(Array.from({ length: 7 }, (_, i) => ({ id: `cena-${i}`, intent: "demo", narration: words, screen: [{ text: "Texto", span: [0, 0], role: "focal" }] })));
  const long = { schema: "video-script@2", title: "Longo", state: "approved", hash: hashLinesV2(lines), lines };
  const scenes = lines.map((/** @type {any} */ l) => ({ id: l.id, intent: "demo", layout: "headline-center", background: "bg-a", blocks: [{ type: "headline", role: "focal", slot: "lead", screen: 0 }] }));
  const out = validateScenesV2({ ...doc, script_hash: long.hash, scenes }, { tokens: TOKENS, script: long });
  has(out.errors, "scenes", "total_too_long");
  assert.equal(out.totalDuration, 70000);
});

test("the strike line of a label crosses the middle of the text: centred on the x-height and nearly flat", () => {
  const { script, doc } = fresh();
  const html = /** @type {string} */ (compileScenesV2(doc, { script }).html);
  const m = /<div data-pid="s2b3-t"[^>]*line-height:(\d+)px;[^>]*>[^<]*na m[^<]*<\/div><svg style="[^"]*top:(-?\d+)px;"[^>]*><path data-pid="s2b3-x" d="M6 (\d+) L \d+ (\d+)"/.exec(html);
  assert.ok(m, "strike of the scene 3 label found in the html");
  const [lineH, top, y0, y1] = m.slice(1).map(Number);
  const middle = top + (y0 + y1) / 2;
  assert.ok(middle >= lineH * 0.48 && middle <= lineH * 0.56, `middle ${middle} of a ${lineH} px line`);
  assert.ok(Math.abs(y0 - y1) <= 8, `rise ${Math.abs(y0 - y1)} px`);
});

test("the approval card header follows the final scene durations after a re-timing", () => {
  const { script, doc } = fresh();
  assert.match(JSON.stringify(doc), /roteiro · 5 cenas · 20 s/);
  doc.scenes[1].dur = 6300; doc.scenes[2].dur = 7300; doc.scenes[0].dur = 5200; doc.scenes[3].dur = 4800; doc.scenes[4].dur = 3500;
  retitleApproval(doc);
  assert.match(JSON.stringify(doc), /roteiro · 5 cenas · 27 s/);
  assert.equal(compileScenesV2(doc, { script }).ok, true);
});
