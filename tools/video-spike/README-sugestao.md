# EP-28.10 spike: how to rerun the clip-suggestion measurement

Scripts only; no product code. Input is read from the main checkout (`projects/harness-leca/video/demo-legendas/`,
override with `SPIKE_DATA_DIR`); outputs go to `trabalho/spike-sugestao/` (local data, not tracked by git).
Every mode returns N = 5 clips of 30 to 90 s, non-overlapping, with start/end in ms and a one-line reason in Portuguese.

Run from the repository root:

| Step | Command | Notes |
|---|---|---|
| A and A+ (rules, rules + loudness) | `node tools/video-spike/run-rules.js` | Seconds. Loudness is read straight from `audio-16k.wav` (no ffmpeg). |
| B (local Ollama) | `node tools/video-spike/run-ollama.js` | Needs the Ollama daemon and `qwen3.5:4b` (`SPIKE_OLLAMA_MODEL` to change). Minutes on CPU; log in `ollama.log`. |
| C (Claude CLI, haiku) | `node tools/video-spike/run-claude.js` | Sends transcript TEXT only to an external service; run it only with the person's consent. Log in `claude.log`. |
| Review page | `node tools/video-spike/build-review.js` | Writes `revisao.html`, `chave.json`, `resultados.json`. |

Blind review: open `trabalho/spike-sugestao/revisao.html` in a browser (it loads `../../bruto/live-gta.mp4`), mark each
clip, press "Salvar avaliação" and keep `avaliacao-spike.json`. Do not open `chave.json` before finishing.
Acceptance rate per mode = good / reviewed, joining the answers with `chave.json`.

Cost of mode C is not estimated here: take it from the provider's official pricing page (link and date).
