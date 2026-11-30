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

## Round 2 (virality criteria and audio reactions)

Round 1 clips were judged not viral. Round 2 adds audio reaction markers and a virality prompt. N = 5 clips of 20 to 60 s per
mode, non-overlapping. Outputs go to `trabalho/spike-sugestao/rodada-2/` (round-1 files are not touched).

| Step | Command | Notes |
|---|---|---|
| 1 Reaction detector | `node tools/video-spike/sugestao-reacao.js` | About 2 s. Loudness jumps over a 120 s rolling median, plus a rough shout/laugh cue (zero-crossing and brightness ratios). Writes `reacoes.json`. |
| 2 No-VAD re-transcription | `node tools/video-spike/sugestao-nvad.js 20 10` | Top 20 windows of 60 s, faster-whisper `base` with `--no-vad`, local, about 6 min on CPU. Writes `nvad.json`. Optional: later steps use it when present. |
| 3 R2-A rules-audio-v2 | `node tools/video-spike/run-rules-v2.js` | No model. Milliseconds. |
| 4 R2-C haiku-viral | `node tools/video-spike/run-haiku-viral.js` | Sends transcript TEXT and reaction markers to an external service; only with the person's consent. Log in `haiku-viral.log`. |
| 5 Review page | `node tools/video-spike/build-review-r2.js` | Writes `revisao.html`, `chave.json`, `resultados.json`. |

Review: open `rodada-2/revisao.html` (video at `../../../bruto/live-gta.mp4`), mark the clips, press "Salvar avaliação".
It downloads `avaliacao-spike-r2.json` and also shows the JSON in a text box with a "Copiar" button, in case the download is blocked.
Do not open `chave.json` before finishing.

## Round 3 (visual: scene changes and frames)

Rounds 1 and 2 used text and audio only and found no viral clip. Round 3 looks at the picture. Outputs go to `trabalho/spike-sugestao/rodada-3/`.
Steps 1 and 2 and V-L are CPU heavy: run them when no other long job (for example a long transcription) is using the machine.

| Step | Command | Notes |
|---|---|---|
| 1 Scene changes and visual activity | `node tools/video-spike/sugestao-cenas.js` | Local. One ffmpeg pass over a 320 px, 5 fps stream; a scene change is a score above 0.35. Writes `cenas.json`. |
| 2 and 3 Candidates and frames | `node tools/video-spike/sugestao-cand-visual.js` | Local, no model. Top 15 windows of 40 s from reaction, scene and speech signals (weights 0.4 / 0.4 / 0.2), then 4 JPEG frames (480 px) each. Writes `candidatos.json` and the frames. |
| 4 V-H haiku-vision | `node tools/video-spike/run-haiku-vision.js` | Sends transcript TEXT, reaction markers and low-resolution frames to an external service; only with the person's consent. The frames are copied to a scratch folder in the OS temp dir (deleted after each call) and the CLI runs there with `--tools Read` only. `SPIKE_LIMIT=n` limits candidates. |
| 5 V-L qwen-vision | `node tools/video-spike/run-qwen-vision.js` | Local Ollama `qwen3.5:4b` with base64 images, think off. Stops after 5 candidates if the mean is over 90 s each. |
| 6 Review page | `node tools/video-spike/build-review-r3.js` | Top 5 of each mode merged, shuffled with a fixed seed; writes `revisao.html`, `chave.json`, `resultados.json`. |

Review: open `rodada-3/revisao.html` (video at `../../../bruto/live-gta.mp4`), mark the clips, press "Salvar avaliação"; it downloads
`avaliacao-spike-r3.json` and shows a copyable text box. Do not open `chave.json` before finishing.
