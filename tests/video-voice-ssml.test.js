// @ts-check
// EP-30.16: SSML for the local voice. The pure builder and the call that is made need no Windows; the real
// SpeakSsml check runs only where System.Speech and the pt-BR voice exist, and skips cleanly elsewhere.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { buildSsml, escapeXml, sentencesOf } = require("../ui/server/services/video-voice-ssml.service");
const { createVoice, VoiceError } = require("../ui/server/services/video-voice.service");
const { wavDurationMs } = require("../ui/server/services/video-timing-store.service");

test("buildSsml: one sentence element each, a break between sentences, text escaped", () => {
  const ssml = buildSsml("Você não precisa de editor. Faça um vídeo! Certo?");
  assert.match(ssml, /^<speak version="1\.0" xmlns="http:\/\/www\.w3\.org\/2001\/10\/synthesis" xml:lang="pt-BR">/);
  assert.equal((ssml.match(/<s>/g) || []).length, 3);
  assert.equal((ssml.match(/<break time="250ms"\/>/g) || []).length, 2);
  assert.ok(ssml.endsWith("</s></speak>"));
  assert.match(buildSsml("Um. Dois.", { breakMs: 400 }), /<break time="400ms"\/>/);
  assert.equal(buildSsml("A <b> & \"c\"").includes("<b>"), false);
  assert.equal(escapeXml("a&b<c>'\""), "a&amp;b&lt;c&gt;&apos;&quot;");
  assert.deepEqual(sentencesOf("Um dia. Dois dias"), ["Um dia.", "Dois dias"]);
});

test("the SSML voice asks System.Speech for SpeakSsml and sends SSML; the plain voice is unchanged", async () => {
  /** @type {any[]} */ const calls = [];
  const run = /** @type {any} */ ((/** @type {string} */ _bin, /** @type {string[]} */ args, /** @type {any} */ opts, /** @type {() => void} */ cb) => { calls.push({ args, env: opts.env }); cb(); });
  const plain = createVoice({ engine: "sapi", platform: "win32", run });
  const ssml = createVoice({ platform: "win32", run, ssml: true });
  assert.equal(plain.id, "sapi:Microsoft Maria Desktop");
  assert.equal(ssml.id, "sapi:Microsoft Maria Desktop+ssml", "another cache key: an SSML wave is not reused for plain text");
  await plain.speak("Um. Dois.", "out.wav");
  await ssml.speak("Um. Dois.", "out.wav");
  assert.match(calls[0].args[3], /\$s\.Speak\(\$env:HARNESS_TTS_TEXT\)/);
  assert.equal(calls[0].env.HARNESS_TTS_TEXT, "Um. Dois.");
  assert.match(calls[1].args[3], /\$s\.SpeakSsml\(\$env:HARNESS_TTS_TEXT\)/);
  assert.match(calls[1].env.HARNESS_TTS_TEXT, /^<speak .*<s>Um\.<\/s><break time="250ms"\/><s>Dois\.<\/s><\/speak>$/);
});

test("the SSML voice still refuses other systems and empty text", async () => {
  await assert.rejects(createVoice({ platform: "linux", ssml: true }).speak("Oi.", "x.wav"), (e) => e instanceof VoiceError && e.code === "voice_unavailable");
  await assert.rejects(createVoice({ platform: "win32", ssml: true }).speak("  ", "x.wav"), (e) => e instanceof VoiceError && e.code === "text_invalid");
});

test("SpeakSsml on the real voice: the break between sentences lengthens the audio (skips without Windows SAPI)", async (t) => {
  if (process.platform !== "win32") return t.skip("System.Speech exists only on Windows");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ssml-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const text = "Você não precisa de editor. Faça um vídeo.";
  const a = path.join(dir, "a.wav");
  const b = path.join(dir, "b.wav");
  try {
    await createVoice({ ssml: true, breakMs: 0 }).speak(text, a);
    await createVoice({ ssml: true, breakMs: 500 }).speak(text, b);
  } catch (err) {
    if (err instanceof VoiceError && err.code === "voice_failed") return t.skip(`the pt-BR voice is not installed: ${err.message.slice(0, 80)}`);
    throw err;
  }
  const short = /** @type {number} */ (wavDurationMs(fs.readFileSync(a)));
  const long = /** @type {number} */ (wavDurationMs(fs.readFileSync(b)));
  assert.ok(short > 500, `the voice spoke (${short} ms)`);
  assert.ok(long - short >= 350 && long - short <= 650, `a 500 ms break adds about 500 ms, added ${long - short} ms`);
});
