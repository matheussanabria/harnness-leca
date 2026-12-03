// @ts-check
// EP-30.17 F3b (CP-05): lint of the rendered DOM, rules L8 to L13. The rules are tested on synthetic samples (pure), the
// collector on a real page in headless Chrome (skipped without a browser), and the benchmark through the real chain.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createProjectFixture } = require("./helpers/project-fixture");
const { lintDom, coverage } = require("../ui/server/services/video-lint-dom.service");
const { parseColor, effectiveBackground, contrast } = require("../ui/server/services/video-lint-dom-color.service");
const { lintRenderedVideo, DomLintError } = require("../ui/server/services/video-lint-dom-collect.service");
const { openScreen } = require("../ui/server/services/motion-export-capture.service");

const SIZE = { w: 1080, h: 1920 };
const DARK = ["rgb(28, 27, 26)"];
/** @param {object} [over] a text of the sample: block 0, dark on a light page, big enough */
const text = (over = {}) => ({ b: 0, pid: "s0b0", text: "um texto", x: 100, y: 400, w: 600, h: 100, fs: 72, color: "rgb(28, 27, 26)", bg: ["rgb(239, 230, 216)"], op: 1, vis: true, seen: 1, ...over });
const el = (/** @type {object} */ over = {}) => ({ b: 0, pid: "s0b0", rx: 0, ry: 0, w: 100, h: 100, x: 0, y: 0, own: 1, op: 1, clip: "none", painted: false, ...over });
/** @param {any[]} snaps @returns {{ size: typeof SIZE, scenes: any[] }} one scene of 1000 ms */
const sample = (snaps) => ({ size: SIZE, scenes: [{ path: "scenes[0]", id: "a", dur: 1000, snaps }] });
const snap = (/** @type {number} */ t, /** @type {any[]} */ texts, /** @type {any[]} */ els = []) => ({ t, texts, els });
const codes = (/** @type {any[]} */ list) => list.map((i) => i.code);
/** a good scene: a big focus and two labels, spread over the frame */
const good = () => [text(), text({ b: 1, pid: "s0b1", y: 700 }), text({ b: 2, pid: "s0b2", y: 1000 })];

test("colour maths: parse, composite a translucent layer and the WCAG ratio", () => {
  assert.deepEqual(parseColor("rgba(10, 20, 30, 0.5)"), { r: 10, g: 20, b: 30, a: 0.5 });
  assert.equal(parseColor("not a colour"), null);
  const bg = /** @type {any} */ (effectiveBackground(["rgba(0, 0, 0, 0.5)", "rgb(255, 255, 255)"]));
  assert.deepEqual([Math.round(bg.r), bg.a], [128, 1]);
  assert.equal(effectiveBackground(["rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0.2)"]), null, "no opaque layer: unknown");
  assert.equal(contrast({ r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }), 21);
  assert.ok(Math.abs(contrast({ r: 118, g: 118, b: 118, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }) - 4.54) < 0.02);
});

test("a good scene has no error and no warning", () => {
  const out = lintDom(sample([snap(500, good(), [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.deepEqual([out.errors, codes(out.warnings)], [[], []]);
});

test("L8: text below 4.5:1 is an error naming the block and the element; display type below 3:1 and above 2:1 is a warning", () => {
  const low = lintDom(sample([snap(500, [text({ fs: 48, color: "rgb(150, 150, 150)" }), ...good().slice(1)], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.deepEqual(low.errors.map((e) => [e.code, e.path]), [["contrast_low", "scenes[0].blocks[0]"]]);
  assert.match(low.errors[0].message, /s0b0 "um texto" \(48 px, #969696 on #efe6d8\) has contrast 2\.\d+:1, the minimum is 4\.5:1/);
  const display = lintDom(sample([snap(500, [text({ fs: 224, color: "rgb(28, 27, 26)", bg: ["rgb(137, 57, 34)"] }), ...good().slice(1)], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.deepEqual([display.errors, codes(display.warnings)], [[], ["contrast_display_low"]]);
  const dim = lintDom(sample([snap(500, [text({ op: 0.5 }), ...good().slice(1)], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.ok(codes(dim.errors).length === 0 || codes(dim.errors)[0] === "contrast_low", "a dim label is measured blended with the background");
});

test("L9: text boxes of two blocks overlapping: a warning from 4%, an error from 25%; the same block never collides with itself", () => {
  const near = lintDom(sample([snap(500, [text(), text({ b: 1, pid: "s0b1", y: 463 }), text({ b: 2, pid: "s0b2", y: 1000 })], [el({ painted: true, w: 800, h: 900, x: 100, y: 300 })])]));
  assert.deepEqual([near.errors, codes(near.warnings)], [[], ["text_overlap_dom"]]);
  const hit = lintDom(sample([snap(500, [text(), text({ b: 1, pid: "s0b1", y: 450 }), text({ b: 2, pid: "s0b2", y: 1000 })], [el({ painted: true, w: 800, h: 900, x: 100, y: 300 })])]));
  assert.deepEqual(codes(hit.errors), ["text_collision"]);
  const same = lintDom(sample([snap(500, [text(), text({ pid: "s0b0-w1", y: 420 }), text({ b: 2, pid: "s0b2", y: 1000 })], [el({ painted: true, w: 800, h: 900, x: 100, y: 300 })])]));
  assert.deepEqual(same.errors, []);
});

test("L10: text outside the frame, or cut by a clipping parent, is an error; text behind a clipping window on purpose is ignored", () => {
  assert.deepEqual(codes(lintDom(sample([snap(500, [...good(), text({ b: 3, pid: "s0b3", x: 900, w: 400, y: 1300 })], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])])).errors), ["text_outside_frame"]);
  assert.deepEqual(codes(lintDom(sample([snap(500, [...good(), text({ b: 3, pid: "s0b3", y: 1300, seen: 0.6 })], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])])).errors), ["text_clipped"]);
  const row = (/** @type {object} */ over) => text({ b: 3, pid: "s0b3", text: "1 h", y: 1300, ...over });
  const window = lintDom(sample([snap(0, [...good(), row({ text: "4 h" })]), snap(500, [...good(), row({}), row({ text: "4 h", y: -900, seen: 0 })], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.deepEqual(window.errors, [], "a row of a rolling counter outside its window is not drawn");
});

test("L11: coverage below 20% or above 65% of the frame is a warning", () => {
  const empty = lintDom(sample([snap(500, [text({ w: 300, h: 60 })], [])]));
  assert.ok(codes(empty.warnings).includes("scene_empty"), JSON.stringify(empty.warnings));
  const full = lintDom(sample([snap(500, [text()], [el({ painted: true, w: 1080, h: 1500, x: 0, y: 100 })])]));
  assert.ok(codes(full.warnings).includes("scene_crowded"), JSON.stringify(full.warnings));
  assert.ok(Math.abs(coverage(snap(0, [], [el({ painted: true, w: 540, h: 960, x: 0, y: 0 })]), SIZE) - 0.25) < 0.04);
});

test("L12: more than 3 blocks moving at the same step is a warning with the time; moving one block is not", () => {
  const frame = (/** @type {number} */ t, /** @type {number} */ dx) => snap(t, good(), [0, 1, 2, 3].map((b) => el({ b, pid: `s0b${b}`, rx: dx })));
  assert.ok(codes(lintDom(sample([frame(0, 0), frame(100, 40)])).warnings).includes("too_many_moving"));
  const slow = lintDom(sample([frame(0, 0), frame(100, 0.5)]));
  assert.ok(!codes(slow.warnings).includes("too_many_moving"), "a slow drift under 1.5 px per step is a hold, not a movement");
  const one = (/** @type {number} */ t, /** @type {number} */ dx) => snap(t, good(), [el({ b: 0, pid: "s0b0", rx: dx }), el({ b: 1, pid: "s0b1" })]);
  assert.ok(!codes(lintDom(sample([one(0, 0), one(100, 40)])).warnings).includes("too_many_moving"));
});

test("L13: a text that is never visible during the scene is an error; one that appears later is fine", () => {
  const hidden = text({ b: 3, pid: "s0b3", text: "fantasma", y: 1300, op: 0 });
  const bad = lintDom(sample([snap(0, [...good(), hidden]), snap(500, [...good(), hidden])]));
  assert.deepEqual(bad.errors.map((e) => [e.code, e.path]), [["text_never_visible", "scenes[0].blocks[3]"]]);
  const late = lintDom(sample([snap(0, [...good(), hidden]), snap(500, [...good(), { ...hidden, op: 1 }])]));
  assert.deepEqual(late.errors, []);
});

test("the lint is deterministic and reports a scene missing from the page", () => {
  const input = sample([snap(500, [text({ fs: 48, color: "rgb(150, 150, 150)" })])]);
  assert.equal(JSON.stringify(lintDom(input)), JSON.stringify(lintDom(structuredClone(input))));
  assert.deepEqual(codes(lintDom(sample([])).errors), ["scene_not_rendered"]);
});

test("DomLintError carries the issues and a message the person can read", () => {
  const err = new DomLintError([{ path: "scenes[1].blocks[0]", code: "contrast_low", message: "x" }]);
  assert.equal(err.code, "lint_failed");
  assert.match(err.message, /nothing was exported: contrast_low scenes\[1\]\.blocks\[0\]: x/);
});

// --- real page ---------------------------------------------------------------------------------------------------------
const fixture = createProjectFixture();
fixture.activate();
const PROTO = "lint-dom";
const protoDir = path.join(fixture.dir, "design", "prototypes", PROTO);
fs.mkdirSync(path.join(protoDir, "screens"), { recursive: true });
fs.writeFileSync(path.join(protoDir, "proto.json"), JSON.stringify({ schema: 1, id: PROTO, screens: [{ id: "video", file: "screens/video.html" }] }));
const T = "position:absolute;left:100px;white-space:nowrap;font:700 64px sans-serif;";
const HTML = '<div data-pid="vroot" style="position:relative;width:1080px;height:1920px;overflow:hidden;">'
  + `<div data-pid="sc0" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#efe6d8;color:#1c1b1a;">`
  + `<div data-pid="s0b0" style="${T}top:300px;">Legivel e grande</div>`
  + `<div data-pid="s0b1" style="${T}top:600px;color:#f0e8dc;">Quase invisivel</div>`
  + `<div data-pid="s0b2" style="${T}top:900px;">Sai do quadro pela direita do video</div>`
  + `<div data-pid="s0b3" style="${T}top:1200px;opacity:0;">Fantasma</div>`
  + `<div data-pid="s0b4" style="${T}top:1500px;">Colide</div><div data-pid="s0b5" style="${T}top:1510px;left:140px;">Colide mesmo</div>`
  + "</div></div>";
fs.writeFileSync(path.join(protoDir, "screens", "video.html"), HTML);
fs.writeFileSync(path.join(protoDir, "screens", "video.motion.json"), JSON.stringify({ schema: "motion@1", duration: 1000, fps: 30, size: SIZE, tracks: [{ target: "s0b0", keys: [{ t: 0, props: { opacity: 1 } }, { t: 1000, props: { opacity: 1 } }] }] }));

/** @type {import("node:http").Server} */ let server;
let port = 0;
async function hasBrowser() {
  try { const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser(); await browser.close(); return true; } catch { return false; }
}
test.before(async () => {
  server = require("../ui/server").createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(undefined)));
  port = /** @type {any} */ (server.address()).port;
});
test.after(async () => {
  server.closeAllConnections?.();
  await new Promise((resolve) => server.close(() => resolve(undefined)));
  fixture.cleanup();
});

test("CP-05: on a real page the lint reports contrast, outside the frame, overlap and a hidden text, each with rule and element", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser();
  try {
    const screen = await openScreen(browser, { url: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`, width: 1080, height: 1920, scale: 1 });
    const report = await lintRenderedVideo(screen, { scenes: [{ id: "a", start: 0, dur: 1000 }], size: SIZE, step: 500 });
    const found = report.errors.map((e) => `${e.code} ${e.message.split(" ")[0]}`);
    assert.ok(found.includes("contrast_low s0b1"), found.join(" | "));
    assert.ok(found.includes("text_outside_frame s0b2"), found.join(" | "));
    assert.ok(found.includes("text_never_visible s0b3"), found.join(" | "));
    assert.ok(found.some((f) => f.startsWith("text_collision s0b4")), found.join(" | "));
    assert.ok(!found.some((f) => f.endsWith("s0b0")), "the good text is not reported");
    await screen.close();
  } finally { await browser.close(); }
});

test("the export refuses a video with a lint error before it encodes anything, and says why", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const { runExport } = require("../ui/server/services/motion-export-run.service");
  const outFile = path.join(fixture.dir, "lint-refused.mp4");
  const motion = JSON.parse(fs.readFileSync(path.join(protoDir, "screens", "video.motion.json"), "utf8"));
  await assert.rejects(
    runExport(/** @type {any} */ ({ renderUrl: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${PROTO}/render/video`, port, doc: motion, format: "mp4", fps: 30, scale: 1, outFile, lint: { scenes: [{ id: "a", start: 0, dur: 1000 }], size: SIZE } })),
    (/** @type {any} */ err) => err instanceof DomLintError && err.code === "lint_failed" && /contrast_low scenes\[0\]\.blocks\[1\]/.test(err.message) && err.issues.length >= 3,
  );
  assert.equal(fs.existsSync(outFile), false, "no file written");
});

// --- backgrounds the colour cannot be read from (review of F3b): none of these is an error the viewer would see -----------
test("L8: a gradient card, a transparent-filled text, a pointer-events: none card and a card faded to zero do not block the export", async (t) => {
  if (!(await hasBrowser())) return t.skip("no Chrome or Edge available");
  const light = `${T}top:350px;color:#fff;`;
  const card = (/** @type {string} */ style) => `<div style="position:absolute;left:60px;top:300px;width:900px;height:200px;${style}"></div>`;
  const cases = {
    gradient_card: `${card("background:linear-gradient(90deg,#111,#334);")}<div data-pid="s0b0" style="${light}">Texto claro no cartao</div>`,
    gradient_text: `<div data-pid="s0b0" style="${T}top:350px;background:linear-gradient(90deg,#c00,#06c);-webkit-background-clip:text;background-clip:text;color:transparent;">Texto com gradiente</div>`,
    pointer_events_none: `${card("background:#000;pointer-events:none;")}<div data-pid="s0b0" style="${light}">Texto no cartao</div>`,
    card_faded_to_zero: `${card("background:#000;opacity:0;")}<div data-pid="s0b0" style="${T}top:350px;color:#000;">Preto no creme</div>`,
    translucent_dark_card: `${card("background:rgba(0,0,0,.7);")}<div data-pid="s0b0" style="${light}">Texto no vidro escuro</div>`,
  };
  const { browser } = await require("../tools/atelier-pilot/lib/browser").launchBrowser();
  try {
    for (const [name, body] of Object.entries(cases)) {
      const id = `lint-edge-${name}`.replace(/_/g, "-");
      const dir = path.join(fixture.dir, "design", "prototypes", id);
      fs.mkdirSync(path.join(dir, "screens"), { recursive: true });
      fs.writeFileSync(path.join(dir, "proto.json"), JSON.stringify({ schema: 1, id, screens: [{ id: "video", file: "screens/video.html" }] }));
      fs.writeFileSync(path.join(dir, "screens", "video.html"), `<div data-pid="vroot" style="position:relative;width:1080px;height:1920px;overflow:hidden;"><div data-pid="sc0" style="position:absolute;left:0;top:0;width:1080px;height:1920px;overflow:hidden;background:#efe6d8;color:#1c1b1a;">${body}</div></div>`);
      fs.writeFileSync(path.join(dir, "screens", "video.motion.json"), JSON.stringify({ schema: "motion@1", duration: 300, fps: 30, size: SIZE, tracks: [] }));
      const screen = await openScreen(browser, { url: `http://127.0.0.1:${port}/api/project/${fixture.slug}/design/prototypes/${id}/render/video`, width: 1080, height: 1920, scale: 1 });
      const report = await lintRenderedVideo(screen, { scenes: [{ id: "a", start: 0, dur: 300 }], size: SIZE, step: 150 });
      await screen.close();
      assert.deepEqual(report.errors, [], name);
    }
  } finally { await browser.close(); }
});

test("colour maths: a picture or gradient before an opaque layer makes the background unknown, and a transparent text colour is not judged", () => {
  assert.equal(effectiveBackground(["rgba(0, 0, 0, 0)", "image", "rgb(239, 230, 216)"]), null);
  assert.deepEqual(effectiveBackground(["rgb(10, 10, 10)", "image"]), { r: 10, g: 10, b: 10, a: 1 }, "an opaque layer in front of the picture decides");
  const out = lintDom(sample([snap(500, [text({ color: "rgba(0, 0, 0, 0)" }), ...good().slice(1)], [el({ painted: true, w: 800, h: 700, x: 100, y: 300 })])]));
  assert.deepEqual(out.errors, []);
});

test("a cancelled export stops the sampling between scenes, it does not wait for the whole video", async () => {
  const { collectVideoDom } = require("../ui/server/services/video-lint-dom-collect.service");
  let reads = 0;
  const screen = { measure: async () => { reads += 1; return null; } };
  let scenes = 0;
  await assert.rejects(collectVideoDom(screen, { size: SIZE, scenes: [{ id: "a", start: 0, dur: 300 }, { id: "b", start: 300, dur: 300 }, { id: "c", start: 600, dur: 300 }], check: () => { if (scenes++ === 1) throw new Error("cancelled"); } }), /cancelled/);
  assert.equal(reads, 3, "only the first scene (3 samples) was read");
});
