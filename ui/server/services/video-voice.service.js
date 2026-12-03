// @ts-check
"use strict";
/**
 * The voice of a generated video (EP-30.08, ADR-024): a local synthetic voice behind a small interface, so the engine
 * can change per system. Only Windows (System.Speech, "Microsoft Maria Desktop", pt-BR) is implemented; other systems
 * fail with `voice_unavailable`. Nothing leaves the machine. The text travels in an environment variable, never inside
 * the script, so it cannot be run as a command. Audio is 16 kHz mono 16-bit, the format the local transcriber reads.
 * The default voice is Piper `faber-medium` (EP-30.19), which lives with Kokoro in video-voice-engines/; without it installed the
 * voice is SAPI. Another one is chosen with `createVoice({ engine, voice })`.
 */
const { execFile } = require("child_process");
const { resolveBinary } = require("../../../tools/lib/video/binaries");
const { buildSsml } = require("./video-voice-ssml.service");
const { createPythonVoice, availability, VOICES, DEFAULT_VOICE } = require("./video-voice-engines/python-engine");

const SAPI_VOICE = "Microsoft Maria Desktop";
const DEFAULT_ENGINE = "piper";
const MAX_CHARS = 600;
const TIMEOUT_MS = 60000;

class VoiceError extends Error {
  /** @param {string} code @param {string} message */
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

/** @param {string} speakCall the System.Speech call that reads the text from the environment */
const scriptWith = (speakCall) => [
  "Add-Type -AssemblyName System.Speech",
  "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
  `$s.SelectVoice('${SAPI_VOICE}')`,
  "$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)",
  "$s.SetOutputToWaveFile($env:HARNESS_TTS_OUT, $f)",
  speakCall,
  "$s.Dispose()",
].join("; ");
const SCRIPT = scriptWith("$s.Speak($env:HARNESS_TTS_TEXT)");
const SCRIPT_SSML = scriptWith("$s.SpeakSsml($env:HARNESS_TTS_TEXT)");

/**
 * @typedef {{ id: string, speak: (text: string, outFile: string) => Promise<void>, fellBackFrom?: string, fallbackReason?: string }} Voice
 * @param {{ platform?: string, run?: typeof execFile, ssml?: boolean, breakMs?: number, engine?: "sapi" | "piper" | "kokoro", voice?: string, env?: any, ffmpeg?: string | null, fallback?: boolean }} [deps]
 * ssml: read the text as SSML with a pause between sentences (off by default, so the plain voice and its cache keys do not change).
 * fallback: when the chosen Python voice is not installed, return the SAPI voice (with `fellBackFrom` and `fallbackReason`) instead of one that fails; false keeps the strict behaviour.
 * engine: "piper" (default) or "kokoro" (the Python voices), or "sapi"; `ssml` without an engine means SAPI (id `piper:<voice>`, so the cache key changes with the voice).
 * @returns {Voice}
 */
function createVoice(deps = {}) {
  const wanted = deps.engine || (deps.ssml ? "sapi" : DEFAULT_ENGINE);
  if (wanted !== "sapi") {
    const engine = /** @type {"piper" | "kokoro"} */ (wanted);
    if (!VOICES[engine]) throw new VoiceError("voice_unavailable", `Unknown voice engine "${deps.engine}".`);
    const voice = deps.voice || DEFAULT_VOICE[engine];
    if (!VOICES[engine].includes(voice)) throw new VoiceError("voice_unavailable", `Unknown ${engine} voice "${voice}".`);
    let ready = availability(engine, voice, deps.env);
    // Nobody asked for this voice: also require the converter, so the default never fails where SAPI would work.
    if (ready.ok && !deps.engine) {
      const ffmpeg = deps.ffmpeg === undefined ? resolveBinary({ name: "ffmpeg", envVar: "HARNESS_FFMPEG_PATH" }).path : deps.ffmpeg;
      if (!ffmpeg) ready = { ok: false, problem: "ffmpeg is needed by this voice and was not found" };
    }
    // Environment or model missing: use SAPI (its id is the cache key, so cached audio stays honest) unless fallback is off.
    if (!ready.ok && deps.fallback !== false) return { ...createVoice({ ...deps, engine: "sapi" }), fellBackFrom: `${engine}:${voice}`, fallbackReason: ready.problem };
    return createPythonVoice({ engine, voice, env: deps.env, run: deps.run, ffmpeg: deps.ffmpeg }, (code, message) => new VoiceError(code, message));
  }
  const platform = deps.platform || process.platform;
  const run = deps.run || execFile;
  const ssml = deps.ssml === true;
  return {
    id: ssml ? `sapi:${SAPI_VOICE}+ssml` : `sapi:${SAPI_VOICE}`,
    speak(text, outFile) {
      if (platform !== "win32") return Promise.reject(new VoiceError("voice_unavailable", "The local voice is implemented only for Windows so far."));
      if (typeof text !== "string" || !text.trim() || text.length > MAX_CHARS) return Promise.reject(new VoiceError("text_invalid", `The spoken text must have 1 to ${MAX_CHARS} characters.`));
      return new Promise((resolve, reject) => {
        const spoken = ssml ? buildSsml(text, { breakMs: deps.breakMs }) : text;
        run("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ssml ? SCRIPT_SSML : SCRIPT],
          { timeout: TIMEOUT_MS, windowsHide: true, env: { ...process.env, HARNESS_TTS_TEXT: spoken, HARNESS_TTS_OUT: outFile } },
          (err) => (err ? reject(new VoiceError("voice_failed", `The local voice failed: ${err.message}`)) : resolve()));
      });
    },
  };
}

module.exports = { createVoice, VoiceError, SAPI_VOICE, DEFAULT_ENGINE, availability };
