---
domain: tools
module: video
feature: video-spikes
summary: EP-27.00 throwaway scripts that measure recorded-video editing (transcription, alpha captions, cut) and their report.
paths: [tools/video-spike/**, docs/features/edicao-video-spikes/**, docs/features/video-sugestao-spike/**]
keywords: [video, spike, clips, ollama, suggestion, EP-28, ffmpeg, faster-whisper, mediabunny, captions, alpha, EP-27]
updated: 2026-11-30
---
# Recorded-video spikes (EP-27.00)

Measurement only: nothing here is product code and nothing is wired into `package.json`.

| File | Responsibility |
|---|---|
| `tools/video-spike/transcribe.py` | faster-whisper word timestamps by model: time, peak memory and word error rate against a reference text. |
| `tools/video-spike/alpha.js` | Transparent caption layer at 1080x1920 (`omitBackground`), ms per frame and per state, alpha check, ffmpeg overlay timing. |
| `tools/video-spike/mediabunny-cut.js` | Decode, keep segments, re-encode to MP4 and extract 16 kHz WAV with mediabunny in headless Chrome; optional HTTP Range server for long files. |
| `docs/features/edicao-video-spikes/relatorio.md` | Numbers, limits of the measurement and the recommendation that closes EP-27.01. |
| `docs/features/video-sugestao-spike/` | EP-28.10 dossier: plan and report comparing rules, local Ollama and a cheap external model to suggest clips. |
