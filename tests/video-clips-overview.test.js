// @ts-check
// EP-28.04: overview of the recording (speech and loudness per 5 s), with a small synthetic WAV.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { readOverview } = require("../ui/server/services/video-clips-overview.service");

const RATE = 16000;

/** 16 kHz mono 16-bit WAV: `quiet` seconds of silence, then `loud` seconds of a tone. @param {number} quiet @param {number} loud */
function wav(quiet, loud) {
  const n = (quiet + loud) * RATE;
  const pcm = Buffer.alloc(n * 2);
  for (let i = quiet * RATE; i < n; i++) pcm.writeInt16LE(Math.round(16000 * Math.sin((2 * Math.PI * 440 * i) / RATE)), i * 2);
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

test("CP-08: the overview gives speech and loudness per 5 s block and the second call uses the cache", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness visao "));
  try {
    fs.mkdirSync(path.join(dir, "trabalho"));
    await assert.rejects(() => readOverview(dir, 15000), (/** @type {any} */ e) => e.code === "no_transcription" && e.status === 404);
    // Words only in the loud third block (10 to 15 s), 2.5 s of speech in it.
    const words = [{ text: "a", startMs: 10000, endMs: 11250 }, { text: "b", startMs: 12000, endMs: 13250 }];
    fs.writeFileSync(path.join(dir, "trabalho", "transcricao.json"), JSON.stringify({ language: "pt", words }));
    await assert.rejects(() => readOverview(dir, 15000), (/** @type {any} */ e) => e.code === "no_audio" && e.status === 404);
    fs.writeFileSync(path.join(dir, "trabalho", "audio-16k.wav"), wav(10, 5));

    const first = await readOverview(dir, 15000);
    assert.equal(first.bucketMs, 5000);
    assert.equal(first.durationMs, 15000);
    assert.deepEqual(first.speech, [0, 0, 0.5]);
    assert.equal(first.dbfs.length, 3);
    assert.ok(first.dbfs[2] > first.dbfs[0] + 40, "the tone is far louder than the silence");
    assert.ok(Math.abs(first.dbfs[2] - -9.2) < 0.5, `RMS of a 16000 amplitude tone is about -9.2 dBFS, got ${first.dbfs[2]}`);

    const cache = path.join(dir, "trabalho", "visao-geral.json");
    const stamp = fs.statSync(cache).mtimeMs;
    await new Promise((r) => setTimeout(r, 30));
    assert.deepEqual(await readOverview(dir, 15000), first);
    assert.equal(fs.statSync(cache).mtimeMs, stamp, "the cache was not rewritten");

    fs.writeFileSync(path.join(dir, "trabalho", "audio-16k.wav"), wav(5, 10));
    const rebuilt = await readOverview(dir, 15000);
    assert.ok(rebuilt.dbfs[1] > rebuilt.dbfs[0] + 40, "a changed WAV rebuilds the cache");
  } finally { removeDir(dir); }
});
