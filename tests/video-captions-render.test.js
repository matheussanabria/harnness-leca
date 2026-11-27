// @ts-check
// EP-27.06: caption styles and the transparent PNG render (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const zlib = require("zlib");
const { buildCaptions } = require("../ui/server/services/video-captions-layout.service");
const { validateCaptions } = require("../ui/server/services/video-schema-captions");
const { renderCaptions, planRender } = require("../ui/server/services/video-captions-render.service");
const { STYLE_PRESETS } = require("../ui/server/services/video-captions-style");
const { openScreen } = require("../ui/server/services/motion-export-capture.service");
const { resolveBrowser } = require("../tools/lib/video/binaries");

/** @param {string} text */
const wordsOf = (text) => text.split(" ").map((t, i) => ({ text: t, startMs: i * 400, endMs: i * 400 + 350 }));
/** @param {object} style @param {string} [text] @param {object} [options] */
const captionsWith = (style, text = "Hoje eu vou mostrar", options = {}) => buildCaptions(wordsOf(text), { language: "pt", style, ...options });
/** @param {string} code */
const withCode = (code) => (/** @type {any} */ e) => e.code === code;

/** Minimal reader for the 8-bit RGBA PNG that Chrome writes. @param {Buffer} png */
function decodePng(png) {
  let at = 8;
  let width = 0;
  let height = 0;
  /** @type {Buffer[]} */ const data = [];
  while (at < png.length) {
    const length = png.readUInt32BE(at);
    const type = png.toString("ascii", at + 4, at + 8);
    const body = png.subarray(at + 8, at + 8 + length);
    if (type === "IHDR") { width = body.readUInt32BE(0); height = body.readUInt32BE(4); assert.deepEqual([body[8], body[9]], [8, 6], "8-bit RGBA expected"); }
    if (type === "IDAT") data.push(body);
    at += length + 12;
  }
  const raw = zlib.inflateSync(Buffer.concat(data));
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const left = x >= 4 ? pixels[y * stride + x - 4] : 0;
      const up = y ? pixels[(y - 1) * stride + x] : 0;
      const corner = y && x >= 4 ? pixels[(y - 1) * stride + x - 4] : 0;
      const p = left + up - corner;
      const pa = Math.abs(p - left);
      const pb = Math.abs(p - up);
      const pc = Math.abs(p - corner);
      const paeth = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      const add = [0, left, up, (left + up) >> 1, paeth][filter];
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + add) & 255;
    }
  }
  return { width, height, pixels };
}

/** Bounding box of the clearly visible pixels, the maximum alpha and whether a colour appears. */
function inspect(file, rgb = [0, 0, 0]) {
  const { width, height, pixels } = decodePng(fs.readFileSync(file));
  const box = { left: width, right: 0, top: height, bottom: 0 };
  let maxAlpha = 0;
  let colour = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = (y * width + x) * 4;
      const a = pixels[i + 3];
      maxAlpha = Math.max(maxAlpha, a);
      if (a > 150) { box.left = Math.min(box.left, x); box.right = Math.max(box.right, x); box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y); }
      if (a > 240 && Math.abs(pixels[i] - rgb[0]) < 6 && Math.abs(pixels[i + 1] - rgb[1]) < 6 && Math.abs(pixels[i + 2] - rgb[2]) < 6) colour += 1;
    }
  }
  return { width, height, box, maxAlpha, colour, cornerAlpha: pixels[3] };
}

// The shadow of a glyph may reach a few pixels past the text box; the text itself must stay inside the safe area.
const SHADOW = 24;
/** @param {{ left: number, right: number, top: number, bottom: number }} box */
function assertSafe(box) {
  assert.ok(box.left >= 90 - SHADOW && box.right <= 990 + SHADOW && box.top >= 220 - SHADOW && box.bottom <= 1500 + SHADOW, JSON.stringify(box));
}

const browser = resolveBrowser();
const REAL = { skip: !(browser.found && process.platform === "win32") && "needs Windows with Chrome or Edge (local Segoe UI font)" };

test("CP-07: the three styles are valid choices and anything else is refused", () => {
  assert.deepEqual(Object.keys(STYLE_PRESETS), ["yellow", "box", "band"]);
  for (const preset of Object.keys(STYLE_PRESETS)) assert.equal(validateCaptions(captionsWith({ preset })).ok, true);
  const base = captionsWith({ preset: "band" });
  const errors = (/** @type {object} */ style) => validateCaptions({ ...base, style }).errors.map((e) => e.path);
  assert.deepEqual(errors({ preset: "neon" }), ["style.preset"]);
  assert.deepEqual(errors({}), ["style.preset"]);
  assert.deepEqual(errors({ preset: "box", font: "Comic", fontSize: 200, uppercase: "yes", css: "x" }), ["style.css", "style.font", "style.fontSize", "style.uppercase"]);
});

test("CP-08: rendering needs a chosen style, a 9:16 size and a sane number of images, before any browser opens", async () => {
  let launched = 0;
  const launch = async () => { launched += 1; throw new Error("should not launch"); };
  const captions = captionsWith({ preset: "box" });
  const go = (/** @type {object} */ over) => () => renderCaptions({ captions, durationMs: 2000, outDir: path.join(os.tmpdir(), "never"), launch, ...over });
  await assert.rejects(go({ captions: buildCaptions(wordsOf("sem estilo")) }), withCode("style_required"));
  await assert.rejects(go({ size: { w: 1800, h: 1080 } }), withCode("unsupported_size"));
  await assert.rejects(go({ fps: 25 }), withCode("invalid_fps"));
  await assert.rejects(go({ maxImages: 2 }), withCode("too_many_images"));
  await assert.rejects(go({ durationMs: 100 }), withCode("invalid_captions"));
  await assert.rejects(go({ signal: AbortSignal.abort() }), withCode("cancelled"));
  assert.equal(launched, 0);
  const plan = planRender({ captions, durationMs: 2000, fps: 30 });
  assert.deepEqual([plan.style.font, plan.style.fontSize, plan.totalFrames, plan.data.position], ["Montserrat", 72, 60, "bottom"]);
});

test("CP-09: each style renders real transparency, inside the safe area, with its highlight colour", REAL, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "legenda estilo "));
  try {
    for (const [preset, rgb] of /** @type {[string, number[]][]} */ ([["yellow", [255, 212, 0]], ["box", [109, 40, 217]], ["band", [56, 189, 248]]])) {
      const outDir = path.join(base, preset);
      const result = await renderCaptions({ captions: captionsWith({ preset, font: "Segoe UI" }), durationMs: 2000, outDir });
      assert.ok(result.images >= 4, `${preset}: ${result.images}`);
      const shot = inspect(path.join(outDir, "00001.png"), rgb);
      assert.deepEqual([shot.width, shot.height, shot.cornerAlpha, shot.maxAlpha], [1080, 1920, 0, 255], preset);
      assert.ok(shot.colour > 50, `${preset}: highlight colour pixels ${shot.colour}`);
      assertSafe(shot.box);
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("CP-10: one image per change, a contiguous table and only the renderer's own old files replaced", REAL, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "legenda tabela "));
  try {
    fs.writeFileSync(path.join(base, "00099.png"), "old");
    fs.writeFileSync(path.join(base, "notas.txt"), "keep");
    const captions = captionsWith({ preset: "band", font: "Segoe UI" }, "um dois tres");
    /** @type {number[]} */ const progress = [];
    const result = await renderCaptions({ captions, durationMs: 4000, outDir: base, size: { w: 540, h: 960 }, onProgress: (done) => progress.push(done) });
    const doc = JSON.parse(fs.readFileSync(result.file, "utf8"));
    assert.deepEqual([doc.schema, doc.fps, doc.totalFrames, doc.style.preset], ["caption-states@1", 30, 120, "band"]);
    assert.equal(doc.items.length, result.states);
    assert.equal(progress.length, result.states);
    doc.items.forEach((/** @type {any} */ item, /** @type {number} */ i) => assert.equal(item.startFrame, i ? doc.items[i - 1].endFrame : 0));
    assert.equal(doc.items[doc.items.length - 1].endFrame, 120);
    assert.equal(doc.items[doc.items.length - 1].image, null);
    const images = doc.items.map((/** @type {any} */ item) => item.image).filter(Boolean);
    assert.deepEqual([images.length, result.images], [3, 3]);
    assert.deepEqual(fs.readdirSync(base).sort(), [...images, "estados.json", "notas.txt"].sort());
    assert.deepEqual([inspect(path.join(base, images[0])).width, inspect(path.join(base, images[0])).height], [540, 960]);
    const bytes = images.map((/** @type {string} */ name) => fs.readFileSync(path.join(base, name)).toString("base64"));
    assert.equal(new Set(bytes).size, 3, "each highlighted word gives a different image");
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("CP-11: a line wider than the safe area is shrunk to fit, even at the largest size in capitals", REAL, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "legenda larga "));
  try {
    const captions = captionsWith({ preset: "band", font: "Segoe UI", fontSize: 104, uppercase: true }, "WWWWWWWWWWWWWWWWWWWWWWWWWW MMMMMMMMMMMM palavra", { maxCharsPerLine: 40 });
    await renderCaptions({ captions, durationMs: 1500, outDir: base });
    assertSafe(inspect(path.join(base, "00000.png")).box);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("CP-12: a font that does not load is an error, never a silent fallback", { skip: !browser.found && "no browser" }, async () => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "legenda fonte "));
  const { loadPlaywright } = require("../tools/atelier-pilot/lib/browser");
  const launch = async () => ({ browser: await loadPlaywright().chromium.launch({ executablePath: browser.path, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1:1"] }) });
  try {
    await assert.rejects(() => renderCaptions({ captions: captionsWith({ preset: "yellow" }), durationMs: 2000, outDir: base, launch }), withCode("font_unavailable"));
    assert.equal(fs.existsSync(path.join(base, "estados.json")), false);
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
});

test("CP-13: the motion capture stays opaque unless transparency is asked for", async () => {
  /** @type {any[]} */ const shots = [];
  const page = {
    route: async () => undefined, goto: async () => ({ ok: () => true }), evaluate: async () => true,
    screenshot: async (/** @type {any} */ options) => { shots.push(options); return Buffer.alloc(0); },
  };
  const fake = /** @type {any} */ ({ newContext: async () => ({ newPage: async () => page, close: async () => undefined }) });
  const screen = await openScreen(fake, { url: "http://127.0.0.1:1/x", width: 10, height: 10, scale: 1 });
  await screen.shot(0);
  await screen.shot(0, { transparent: true });
  assert.deepEqual(shots.map((s) => s.omitBackground), [undefined, true]);
});
