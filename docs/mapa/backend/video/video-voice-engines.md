---
domain: backend
module: video
feature: video-voice-engines
summary: EP-30.19 spike: optional Piper and Kokoro voices in an isolated venv, Piper faber-medium as default, SAPI as fallback.
paths: [ui/server/services/video-voice.service.js, ui/server/services/video-voice-engines/python-engine.js, ui/server/services/video-voice-engines/synth.py, tests/video-voice-adapter.test.js, docs/features/video-do-zero/motion-2/vozes-spike.md]
keywords: [voice, tts, piper, kokoro, sapi, engine, venv, fallback, rtf, wer, licence, ep-30-19, f5, spike]
updated: 2026-12-03
---
# Video voice engines (F5 spike)

Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.19-*.md`. The default voice is Piper `faber-medium`; without the venv, model or ffmpeg it is SAPI. Others are chosen with `createVoice({ engine, voice })`. The video doctor lists both engines as optional.

| Path | What it does |
|---|---|
| `ui/server/services/video-voice.service.js` | `createVoice`: Piper by default (`ssml` means SAPI); `engine` picks `sapi`, `piper` or `kokoro`, falls back to SAPI when not installed (`fallback: false` to fail). |
| `ui/server/services/video-voice-engines/python-engine.js` | Finds the venv and models (env vars or default tools folder), checks availability from files only, runs `synth.py` without a shell, converts to 16 kHz mono with ffmpeg, cleans temporary files. |
| `ui/server/services/video-voice-engines/synth.py` | Runner started in the venv: reads the text from `HARNESS_TTS_TEXT` and writes a wav with Piper or Kokoro. |
| `tests/video-voice-adapter.test.js` | Adapter tests with fake processes and files; one real Piper test that skips when Piper is absent. |
| `docs/features/video-do-zero/motion-2/vozes-spike.md` | Spike report: method, WER and RTF per voice, licences, install, open decision. |
