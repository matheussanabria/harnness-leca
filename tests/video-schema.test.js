// @ts-check
// EP-27.01: pure validators for video-edit@1 and captions@1 (ADR-021).
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateVideoEdit, DEFAULT_MAX_DURATION_MS, ABSOLUTE_MAX_DURATION_MS } = require("../ui/server/services/video-schema.service");
const { validateCaptions } = require("../ui/server/services/video-schema-captions");

/** @param {object} [over] */
function edit(over = {}) {
  return {
    schema: "video-edit@1", fps: 30, size: { w: 1080, h: 1920 }, source: "bruto/gravacao.mp4",
    cuts: { mode: "manual", keep: [{ from: 0, to: 10000 }, { from: 20000, to: 40000 }] },
    captions: { mode: "word", file: "trabalho/captions.json", maxLines: 2, safeArea: true },
    overlays: [{ from: 2000, to: 6000, screen: "titulo" }],
    music: { file: "imagens/trilha.mp3", gainDb: -22 },
    style: "estilos/meu-estilo.json",
    ...over,
  };
}

/** @param {object} [over] */
function captions(over = {}) {
  return {
    schema: "captions@1", language: "pt-BR", layout: { maxLines: 2, maxCharsPerLine: 24, position: "bottom" }, highlight: "word",
    words: [{ text: "Olá,", startMs: 0, endMs: 400 }, { text: "pessoal", startMs: 450, endMs: 900 }],
    ...over,
  };
}

/** @param {{ errors: { code: string }[] }} r */
const codes = (r) => r.errors.map((e) => e.code);
/** @param {{ errors: { code: string, path: string }[] }} r */
const pairs = (r) => r.errors.map((e) => [e.code, e.path]);

test("CP-01: a valid video-edit@1 passes and reports the output duration", () => {
  const r = validateVideoEdit(edit());
  assert.deepEqual({ ok: r.ok, errors: r.errors, warnings: r.warnings }, { ok: true, errors: [], warnings: [] });
  assert.equal(r.outputDurationMs, 30000);
});

test("CP-02: a key outside the allow list is rejected with its path", () => {
  assert.deepEqual(pairs(validateVideoEdit(edit({ script: "alert(1)" }))), [["unknown_key", "script"]]);
  assert.deepEqual(pairs(validateVideoEdit(edit({ captions: { mode: "off", css: "x" } }))), [["unknown_key", "captions.css"]]);
});

test("CP-03: paths that leave the video folder are rejected", () => {
  const bad = ["../x.mp4", "/etc/x.mp4", "C:/x.mp4", "a\\b.mp4", "a//b.mp4", "a/./b.mp4", "bruto/x.exe"];
  for (const source of bad) {
    assert.deepEqual(pairs(validateVideoEdit(edit({ source }))), [["invalid_path", "source"]], source);
  }
  const r = validateVideoEdit(edit({ music: { file: "../m.mp3", gainDb: 0 }, style: "../s.json", captions: { mode: "word", file: "/c.json" } }));
  assert.deepEqual(r.errors.map((e) => e.path).sort(), ["captions.file", "music.file", "style"]);
});

test("CP-04: the duration limit is configurable and capped at 6 hours", () => {
  const bare = { overlays: undefined, captions: undefined };
  const long = edit({ cuts: { mode: "manual", keep: [{ from: 0, to: 2000000 }] }, ...bare });
  assert.deepEqual(codes(validateVideoEdit(long)), ["duration_too_long"]);
  assert.equal(DEFAULT_MAX_DURATION_MS, 1800000);
  assert.equal(validateVideoEdit(long, { maxDurationMs: 3600000 }).ok, true);
  const huge = edit({ cuts: { mode: "manual", keep: [{ from: 0, to: ABSOLUTE_MAX_DURATION_MS + 1 }] }, ...bare });
  assert.deepEqual(codes(validateVideoEdit(huge, { maxDurationMs: Number.MAX_SAFE_INTEGER })), ["duration_too_long"]);
  const auto = edit({ cuts: { mode: "auto-silence", minPauseMs: 400, padMs: 80 }, ...bare });
  assert.deepEqual(codes(validateVideoEdit(auto, { sourceDurationMs: 2000000 })), ["duration_too_long"]);
});

test("CP-05: overlapping segments and segments beyond the source are rejected", () => {
  const overlap = edit({ cuts: { mode: "manual", keep: [{ from: 0, to: 5000 }, { from: 4000, to: 9000 }] }, overlays: undefined });
  assert.deepEqual(pairs(validateVideoEdit(overlap)), [["segments_overlap", "cuts.keep[1]"]]);
  const beyond = validateVideoEdit(edit({ overlays: undefined }), { sourceDurationMs: 30000 });
  assert.deepEqual(pairs(beyond), [["segment_beyond_source", "cuts.keep[1]"]]);
});

test("CP-06: an overlay that ends after the output video is rejected", () => {
  const r = validateVideoEdit(edit({ overlays: [{ from: 29000, to: 31000, screen: "titulo" }] }));
  assert.deepEqual(pairs(r), [["time_out_of_range", "overlays[0].to"]]);
  assert.deepEqual(codes(validateVideoEdit(edit({ overlays: [{ from: 0, to: 1000, screen: "a b" }] }))), ["invalid_screen"]);
});

test("CP-07: a valid captions@1 passes and a small overlap is only a warning", () => {
  assert.deepEqual(validateCaptions(captions(), { durationMs: 1000 }), { ok: true, errors: [], warnings: [] });
  const overlap = validateCaptions(captions({ words: [{ text: "a", startMs: 0, endMs: 500 }, { text: "b", startMs: 100, endMs: 600 }] }));
  assert.equal(overlap.ok, true);
  assert.deepEqual(overlap.warnings.map((w) => w.code), ["word_overlap"]);
});

test("CP-08: markup, bad ranges and unordered words are rejected in captions@1", () => {
  const r = validateCaptions(captions({
    words: [{ text: "<b>x</b>", startMs: 500, endMs: 900 }, { text: "ok", startMs: 600, endMs: 500 }, { text: "late", startMs: 100, endMs: 300 }],
  }));
  assert.deepEqual(pairs(r), [["unsafe_text", "words[0].text"], ["invalid_range", "words[1]"], ["time_not_increasing", "words[2].startMs"]]);
  assert.deepEqual(codes(validateCaptions(captions(), { durationMs: 800 })), ["time_out_of_range"]);
  assert.deepEqual(codes(validateCaptions(captions({ words: [] }))), ["words_required"]);
});

test("CP-09: every error has a path, a code and a message as text", () => {
  const docs = [null, [], "x", {}, edit({ fps: 25, size: { w: 1, h: 99999 }, cuts: [] }), edit({ music: { file: 3, gainDb: 5 }, overlays: {} })];
  const caps = [null, {}, captions({ language: "xx_YY", highlight: "x", layout: { maxLines: 3 } })];
  const results = [...docs.map((d) => validateVideoEdit(d)), ...caps.map((d) => validateCaptions(d))];
  for (const r of results) {
    assert.equal(r.ok, false);
    for (const e of r.errors) assert.deepEqual([typeof e.path, typeof e.code, typeof e.message], ["string", "string", "string"]);
  }
});
