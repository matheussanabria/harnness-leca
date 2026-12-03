---
domain: tools
module: video
feature: video-spikes
summary: EP-27.00 throwaway scripts that measure recorded-video editing (transcription, alpha captions, cut) and their report.
paths: [tools/video-spike/**, docs/features/edicao-video-spikes/**, docs/features/video-sugestao-spike/**, docs/features/video-do-zero/motion-2/prototipo/**, docs/features/video-do-zero/motion-2/marco-visual-e-som/**]
keywords: [video, spike, prototype, motion-2, recipes, EP-30.17, clips, ollama, suggestion, EP-28, ffmpeg, faster-whisper, mediabunny, captions, alpha, EP-27]
updated: 2026-12-03
---
# Recorded-video spikes (EP-27.00)

Measurement only: nothing here is product code and nothing is wired into `package.json`.

| File | Responsibility |
|---|---|
| `tools/video-spike/transcribe.py` | faster-whisper word timestamps by model: time, peak memory and word error rate against a reference text. |
| `tools/video-spike/alpha.js` | Transparent caption layer at 1080x1920 (`omitBackground`), ms per frame and per state, alpha check, ffmpeg overlay timing. |
| `tools/video-spike/mediabunny-cut.js` | Decode, keep segments, re-encode to MP4 and extract 16 kHz WAV with mediabunny in headless Chrome; optional HTTP Range server for long files. |
| `tools/video-spike/sugestao-common.js` | EP-28.10 shared paths, input loading, clip fitting (30-90 s, non-overlap top N) and result writing. |
| `tools/video-spike/sugestao-rules.js` | EP-28.10 modes A and A+: sliding-window text scoring (exclamations, laughter, strong words, chat questions, bursts) plus optional loudness. |
| `tools/video-spike/sugestao-audio.js` | EP-28.10 loudness (dBFS) per second read directly from the 16 kHz mono WAV PCM. |
| `tools/video-spike/sugestao-llm.js` | EP-28.10 modes B and C: shared 10-minute chunking, prompt, JSON parsing and merge. |
| `tools/video-spike/sugestao-procmem.js` | EP-28.10 samples the memory of ollama processes every second with tasklist. |
| `tools/video-spike/f4b-render.js` | EP-30.18 demo: 20 s benchmark with default voice, effects and a generated music track through the product export path; refuses an output folder inside the repository. |
| `tools/video-spike/f4b-stems.js` | EP-30.18 splits the mix into voice-and-effects and music parts and measures them with the product loudness meter. |
| `tools/video-spike/f4b-measure.js` | EP-30.18 measures the demo MP4 with ffmpeg: LUFS, true peak, longest silence, final fade steps, voice minus music inside speech windows. |
| `tools/video-spike/run-rules.js` | EP-28.10 runs and times modes A and A+, writes modo-rules*.json. |
| `tools/video-spike/run-ollama.js` | EP-28.10 mode B: local Ollama (qwen3.5:4b, think off), time, memory and tokens. |
| `tools/video-spike/run-claude.js` | EP-28.10 mode C: Claude CLI haiku from a scratch folder, text only, time and reported usage. |
| `tools/video-spike/build-review.js` | EP-28.10 merges the 20 clips, shuffles with a fixed seed, writes revisao.html, chave.json and resultados.json. |
| `tools/video-spike/sugestao-review-html.js` | EP-28.10 renders the blind review page (no mode names, FontAwesome CDN icons). |
| `tools/video-spike/sugestao-r2-common.js` | EP-28.10 round 2 shared pieces: rodada-2 output folder, 20-60 s clip fitting, reaction file loading. |
| `tools/video-spike/sugestao-reacao.js` | EP-28.10 round 2 audio reaction detector (loudness jumps, zero-crossing and brightness cues) from the 16 kHz PCM. |
| `tools/video-spike/sugestao-nvad.js` | EP-28.10 round 2 re-transcribes the top reaction windows without the voice filter with transcribe_worker.py. |
| `tools/video-spike/sugestao-viral.js` | EP-28.10 round 2 virality prompt (pt-BR criteria and rubric), chunks with reaction markers, JSON parsing. |
| `tools/video-spike/run-rules-v2.js` | EP-28.10 round 2 mode R2-A: reaction-driven rules, no model. |
| `tools/video-spike/run-haiku-viral.js` | EP-28.10 round 2 mode R2-C: Claude CLI haiku with the virality prompt and reaction markers, text only. |
| `tools/video-spike/build-review-r2.js` | EP-28.10 round 2 merges clips, shuffles with a fixed seed, writes rodada-2/revisao.html (download plus copy fallback). |
| `tools/video-spike/sugestao-r3-common.js` | EP-28.10 round 3 shared pieces: rodada-3 folder, ffmpeg resolution, visual prompt (pt-BR) and JSON parsing. |
| `tools/video-spike/sugestao-cenas.js` | EP-28.10 round 3 scene changes (score above 0.35) and per-second visual activity from a downscaled 5 fps ffmpeg pass. |
| `tools/video-spike/sugestao-cand-visual.js` | EP-28.10 round 3 top 15 candidate windows from reaction, scene and speech signals, plus 4 frames each. |
| `tools/video-spike/run-haiku-vision.js` | EP-28.10 round 3 mode V-H: Claude CLI haiku reads 4 low-resolution frames per candidate (Read tool, scratch folder). |
| `tools/video-spike/run-qwen-vision.js` | EP-28.10 round 3 mode V-L: local Ollama qwen3.5:4b with base64 frames, same prompt, time per candidate. |
| `tools/video-spike/build-review-r3.js` | EP-28.10 round 3 merges the top 5 of each mode, shuffles, writes rodada-3/revisao.html (download plus copy fallback). |
| `tools/video-spike/README-sugestao.md` | EP-28.10 how to rerun the suggestion measurement. |
| `tools/video-spike/sugestao-modelos-common.js` | EP-28.12 shared pieces: model spec, live input, Claude and OpenCode text calls, result files. |
| `tools/video-spike/run-modelos.js` | EP-28.12 text arm: one model over the live with the product prompt, parser and selection; resumable per chunk. |
| `tools/video-spike/run-modelos-frames.js` | EP-28.12 frames arm: 6 frames of the windows the text models proposed, judged by Claude vision with the speech around them. |
| `tools/video-spike/sugestao-modelos-frames-prompt.js` | EP-28.12 frames arm rules: window ranking, vision prompt and answer parser. |
| `tools/video-spike/build-review-modelos.js` | EP-28.12 blind review page of all models and, with `--score`, grades per model. |
| `tools/video-spike/sugestao-notas-html.js` | EP-28.12 follow-up: blind review page with a grade from 1 to 5 per clip. |
| `tools/video-spike/proto-f3-recipes.js` | EP-30.17 hand-written Motion 2.0 recipes (pop-overshoot, mask-up, count-up, draw-line...) that append motion@1 keys; the 3 easing curves. |
| `tools/video-spike/proto-f3-timeline.js` | EP-30.17 the 20 s benchmark timeline in 5 scenes and 4 transitions, built only from the recipes. |
| `tools/video-spike/proto-f3-render.js` | EP-30.17 validates and writes the timeline, exports MP4 and one PNG per scene with the production export services, runs freezedetect. |
| `tools/video-spike/marco-render.js` | Milestone render: the benchmark @2 with SAPI voice and scene effects through the real audio path; marco.mp4 and render.json. |
| `tools/video-spike/marco-measure.js` | Measures that MP4 (ffprobe, LUFS, true peak, silences, one frame per scene) into metrics.json. |
| `tools/video-spike/f3a-render.js` | EP-30.17 F3a demo: the benchmark as video-scenes@2 through tools, store and export; PNGs, MP4, metrics. |
| `docs/features/video-do-zero/motion-2/prototipo/` | EP-30.17 visual prototype for owner approval: screen HTML, motion JSON, MP4, PNGs and README (spec of F3: intents, templates, recipes, numbers). |
| `docs/features/edicao-video-spikes/relatorio.md` | Numbers, limits of the measurement and the recommendation that closes EP-27.01. |
| `docs/features/video-sugestao-spike/` | EP-28.10 dossier: plan and report comparing rules, local Ollama and a cheap external model to suggest clips. |
| `docs/features/video-sugestao-spike/relatorio.md` | EP-28.10 report: two rounds, numbers, limits and the recommendation (manual marking first; text-only suggestion not the main path). |
| `docs/features/video-sugestao-spike/relatorio-modelos.md` | EP-28.12 report: models and frames tried, coverage, cost, failures; blind review result and recommendation. |
