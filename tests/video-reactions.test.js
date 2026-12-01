// @ts-check
// EP-28.03: reaction markers from the extracted audio, with a small synthetic WAV.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { removeDir } = require("./helpers/temp-dir");
const { readReactions } = require("../ui/server/services/video-reactions.service");

const RATE = 16000;

/** 16 kHz mono 16-bit WAV: a quiet tone with a loud burst. @param {number} seconds @param {number} burstAt @param {number} burstLen */
function wav(seconds, burstAt, burstLen) {
  const n = seconds * RATE;
  const pcm = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) {
    const s = i / RATE;
    const amp = s >= burstAt && s < burstAt + burstLen ? 16000 : 500;
    pcm.writeInt16LE(Math.round(amp * Math.sin((2 * Math.PI * 440 * i) / RATE)), i * 2);
  }
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8); h.write("fmt ", 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

test("CP-01: reaction markers come with time, strength and kind, and the second call uses the cache", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "harness reacoes "));
  try {
    fs.mkdirSync(path.join(dir, "trabalho"));
    await assert.rejects(() => readReactions(dir), (/** @type {any} */ e) => e.code === "no_audio" && e.status === 404);
    fs.writeFileSync(path.join(dir, "trabalho", "audio-16k.wav"), wav(150, 100, 3));

    const first = await readReactions(dir);
    assert.equal(first.markers.length, 1, "one burst, one marker");
    const [m] = first.markers;
    assert.ok(m.atMs >= 100000 && m.atMs <= 102000, `marker inside the burst, got ${m.atMs}`);
    assert.equal(m.strength, "forte");
    assert.ok(m.kind === "volume" || m.kind === "grito");
    assert.deepEqual(Object.keys(m).sort(), ["atMs", "kind", "strength"]);

    // The cache is used while the WAV is unchanged: a marker edited in the cache comes back as it was written.
    const cacheFile = path.join(dir, "trabalho", "reacoes.json");
    const cache = JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    cache.reactions.markers[0].atMs = 777000;
    fs.writeFileSync(cacheFile, JSON.stringify(cache));
    assert.equal((await readReactions(dir)).markers[0].atMs, 777000);

    // A changed WAV rebuilds the result.
    fs.writeFileSync(path.join(dir, "trabalho", "audio-16k.wav"), wav(150, 60, 3));
    const rebuilt = await readReactions(dir);
    assert.ok(rebuilt.markers[0].atMs >= 60000 && rebuilt.markers[0].atMs <= 62000);
    assert.deepEqual(fs.readdirSync(path.join(dir, "trabalho")).filter((n) => n.endsWith(".tmp")), []);
  } finally { removeDir(dir); }
});
