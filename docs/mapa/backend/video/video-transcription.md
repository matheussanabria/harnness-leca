---
domain: backend
module: video
feature: video-transcription
summary: Local transcription with word timing: audio extraction, windowed faster-whisper worker, json and srt (EP-27.04).
paths: [ui/server/services/video-transcribe-resume.service.js, ui/server/services/video-index.service.js, tests/video-long.test.js, docs/features/video-fonte-longa/**, docs/features/video-fonte-varias-horas/**, ui/server/services/video-transcribe*.service.js, tools/video-transcribe.js, tools/lib/video/transcribe_worker.py, tests/video-transcribe.test.js, tests/video-cli-exit.test.js, docs/features/video-transcricao/**, tests/video-transcribe-progress*.test.js, docs/features/video-transcricao-progressiva/**]
keywords: [video, transcription, whisper, faster-whisper, audio, srt, words, meeting, EP-27]
updated: 2026-11-30
---
# Video transcription

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.04 notes). Offline by default; the audio never leaves the machine without explicit consent.

| File | Responsibility |
|---|---|
| `ui/server/services/video-transcribe.service.js` | ffmpeg audio extraction, engine run with progress and cancel, `transcricao.partial.jsonl`, `transcricao.json` (`transcription@1`) and `.srt`. |
| `ui/server/services/video-transcribe-engine.service.js` | Engine interface and local worker adapter (one JSON object per line), model allow list, `HARNESS_WHISPER_CMD`. |
| `ui/server/services/video-transcribe-words.service.js` | Pure: engine words to `{ text, startMs, endMs }` and SRT cues. |
| `tools/lib/video/transcribe_worker.py` | faster-whisper worker: reads the WAV in 10 min windows cut at silence; downloads a model only with `--allow-download`. |
| `tools/video-transcribe.js` | CLI: `node tools/video-transcribe.js <project> <video-id> <path> [--model] [--language] [--no-vad] [--download-model]`. |
| `tests/video-transcribe.test.js` | CP-01 to CP-09; CP-09 needs the transcription environment. |
| `tests/video-cli-exit.test.js` | Exit codes of the CLIs (transcribe and render): usage 2, coded failures 1, fail fast without ffmpeg or a model. |
| `docs/features/video-transcricao/` | Dossier: BDD, `_status.md` and the recording script `roteiro-gravacao.md`. |
| `ui/server/services/video-transcribe-resume.service.js` | Keeps the finished windows of an earlier run (meta header, `window` lines). |
| `ui/server/services/video-index.service.js` | Pure: sentences and pauses by time (`indice.json`). |
| `ui/server/services/video-disk-space.service.js` | `audioBytesFor` and `assertFreeSpace` (`disk_full`) before the audio extraction (EP-28.07). |
| `tests/video-long.test.js` | EP-28.02 resume and index. |
| `docs/features/video-fonte-longa/` | Dossier of EP-28.02. |
| `docs/features/video-fonte-varias-horas/` | Dossier of EP-28.07 (sources of several hours). |
| `ui/server/services/video-transcribe-progress.service.js` | Final transcription or, while unfinished, the finished windows marked `partial` with `transcribedUntilMs` (EP-28.11). |
| `tests/video-transcribe-progress.test.js` | EP-28.11 CP-01 to CP-07 over the real transcription service with a fake engine. |
| `tests/video-transcribe-progress-http.test.js` | EP-28.11 words route before, during and after the transcription. |
| `docs/features/video-transcricao-progressiva/` | Dossier of EP-28.11 (BDD, prototype and `_status.md`). |
