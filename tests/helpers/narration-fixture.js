// @ts-check
// Fake voice and transcriber of the narration tests (EP-30.20): a real WAV is written, every word lasts `wordMs`, and a
// chosen call can fail with an error that carries a path, to check that it never reaches the person.
const fs = require("node:fs");
const { voiceBurst } = require("./music-fixture");
const { scriptWords } = require("../../ui/server/services/video-words-align.service");
const { VoiceError } = require("../../ui/server/services/video-voice.service");

/** @param {{ wordMs?: number, voiceId?: string, failSpeakAt?: number, failTranscribeAt?: number, fallbackReason?: string }} [o] */
function fakeEngines(o = {}) {
  const wordMs = o.wordMs ?? 300;
  const calls = { speak: 0, transcribe: 0 };
  let lastText = "";
  const voice = {
    id: o.voiceId || "fake:voice",
    ...(o.fallbackReason ? { fellBackFrom: "piper:faber-medium", fallbackReason: o.fallbackReason } : {}),
    async speak(/** @type {string} */ text, /** @type {string} */ out) {
      calls.speak += 1;
      if (calls.speak === o.failSpeakAt) throw new VoiceError("voice_failed", "The voice failed: C:\\secret-folder\\python.exe exited");
      lastText = text;
      fs.writeFileSync(out, voiceBurst((scriptWords(text).length * wordMs) / 1000));
    },
  };
  const transcriber = {
    id: "fake:engine",
    async transcribe() {
      calls.transcribe += 1;
      if (calls.transcribe === o.failTranscribeAt) throw new Error("spawn /home/secret-folder/worker ENOENT");
      return scriptWords(lastText).map((w, i) => ({ text: w, startMs: i * wordMs, endMs: (i + 1) * wordMs - 40 }));
    },
  };
  return { calls, createVoice: () => voice, createTranscriber: () => transcriber };
}

module.exports = { fakeEngines };
