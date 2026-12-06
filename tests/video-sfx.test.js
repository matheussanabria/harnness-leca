// @ts-check
// EP-30.09 RF2: the sound effects are a deterministic service (no Math.random, no third-party file).
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { EFFECT_NAMES, hasEffect, renderEffect, effectWav } = require("../ui/server/services/video-sfx.service");
const { parseWav } = require("../ui/server/services/video-audio-pcm.service");

const hash = (/** @type {Float32Array} */ s) => crypto.createHash("sha256").update(Buffer.from(s.buffer)).digest("hex");

test("RF2: the five effects exist", () => {
  assert.deepEqual([...EFFECT_NAMES].sort(), ["click", "pop", "stamp", "typing", "whoosh"]);
  assert.equal(hasEffect("pop"), true);
  assert.equal(hasEffect("toString"), false, "prototype names are not effects");
});

test("RF2: the same name gives the same samples, and each effect peaks at -1 dB", () => {
  for (const name of EFFECT_NAMES) {
    const a = renderEffect(name);
    assert.equal(hash(a.samples), hash(renderEffect(name).samples), `${name} is deterministic`);
    assert.equal(a.rate, 44100);
    const peak = a.samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    assert.ok(Math.abs(peak - 0.89) < 1e-6, `${name} peak ${peak}`);
    assert.ok(a.samples.length > 2000 && a.samples.length < 44100, `${name} lasts under a second`);
  }
});

test("RF2: the effects differ from each other and an unknown name is refused", () => {
  assert.equal(new Set(EFFECT_NAMES.map((n) => hash(renderEffect(n).samples))).size, EFFECT_NAMES.length);
  assert.throws(() => renderEffect("boom"), /Unknown sound effect "boom"/);
});

test("RF2: the WAV form is a 16-bit mono file that reads back", () => {
  const wav = effectWav("click");
  assert.equal(wav.toString("latin1", 0, 4), "RIFF");
  const back = parseWav(wav);
  assert.equal(back.rate, 44100);
  assert.equal(back.samples.length, renderEffect("click").samples.length);
  assert.ok(Math.abs(back.samples[10] - renderEffect("click").samples[10]) < 1e-3);
});
