---
domain: backend
module: video
feature: video-clips
summary: Clips of a long recording: marking list, overview, batch render and suggestions (EP-28.03, 28.04, 28.05).
paths: [ui/server/services/video-clips*.js, ui/server/controllers/video-clips.controller.js, tests/video-clips*.test.js, ui/server/services/video-platform-split.service.js, ui/server/services/video-crop-keys.service.js, tests/video-crop-keys.test.js, tests/video-platform-split.test.js, docs/features/video-quebra-plataforma/**, tests/video-suggest-game.test.js, docs/features/video-perfil-jogo/**, docs/features/video-marcacao/**, docs/features/video-lote/**, ui/server/db/migrations/029-video-jobs-kind-free.js, ui/server/services/video-batch.service.js, ui/server/services/video-batch-job.service.js, ui/server/services/video-batch-retry.service.js, ui/server/services/video-batch-view.service.js, ui/server/controllers/video-batch.controller.js, tests/video-batch*.test.js, ui/server/services/video-reactions.service.js, ui/server/services/video-suggest-*.js, ui/server/controllers/video-suggest.controller.js, tests/video-suggest*.test.js, tests/video-reactions.test.js, docs/features/video-sugestao/**, ui/server/services/video-suggest-feedback.service.js, tools/video-suggest-feedback.js, tests/video-suggest-feedback.test.js, docs/features/video-ajuste-sinal/**, ui/server/services/video-suggest-titles.service.js, global/video-title-examples.json, tests/video-suggest-titles.test.js, docs/features/video-titulo-gancho/**, docs/features/video-inicio-premissa/**, tests/video-destinos-multiplos.test.js, docs/features/video-destinos-multiplos/**, docs/features/video-entidades/**, ui/server/services/video-suggest-series.service.js, tests/video-suggest-series.test.js, docs/features/video-cortes-em-serie/**]
keywords: [video, clips, recortes, batch, lote, suggestions, sugestao, reactions, EP-28]
updated: 2026-12-02
---
# Video clips (EP-28)

| File | Responsibility |
|---|---|
| `ui/server/services/video-clips.service.js` | EP-28.04: clip list `trabalho/recortes.json` (`video-clips@1`): read, validate, atomic save with `rev` (`stale_clips`). |
| `ui/server/services/video-clips-overview.service.js` | EP-28.04: speech density and loudness (dBFS) per 5 s from the words and the 16 kHz WAV, streamed, cached in `trabalho/visao-geral.json`. |
| `ui/server/controllers/video-clips.controller.js` | EP-28.04: `GET`/`PUT` `.../video/:id/clips` and `GET` `.../video/:id/overview`. |
| `tests/video-clips.test.js`, `tests/video-clips-overview.test.js` | EP-28.04 CP-06 to CP-08. |
| `ui/server/services/video-reactions.service.js` | EP-28.03: reaction markers (`atMs`, `strength`, `kind`) from the 16 kHz WAV, streamed, cached in `trabalho/reacoes.json`. |
| `ui/server/services/video-suggest-engines.service.js` | EP-28.03: engines for suggestions (Ollama local, Claude remote, coming ones disabled) with injectable probes. |
| `ui/server/services/video-suggest-call.service.js` | EP-28.03: one engine call (bare Claude CLI or Ollama), 5 min limit (`engine_timeout`), injectable runner. |
| `ui/server/services/video-suggest-prompt.service.js` | EP-28.03: 10 min chunks of text with times and reaction markers, virality rubric, JSON answer parser. |
| `ui/server/services/video-suggest-feedback.service.js` | EP-35.05: adjustment of a suggested clip (current minus proposed span), report per model, examples only with consent. |
| `ui/server/services/video-suggest-game.service.js` | EP-35.06: game profiles under `knowledge/video-intelligence/games/<id>/` (list with id and name, load catalog, rules and categories). |
| `ui/server/services/video-suggest-game-prompt.service.js` | EP-35.06: the lines and answer format a game profile adds to the request (category and six grades). |
| `ui/server/services/video-suggest-score.service.js` | EP-35.06: Content Score computed from the six grades (weights, visual cap 6, priority P0 to P3, reason note). |
| `ui/server/services/video-suggest-titles.service.js` | EP-35.04: hook-title rule and example titles for the prompt, advisory check of proper names against the speech. Examples in `global/video-title-examples.json`. |
| `ui/server/services/video-suggest-premise.service.js` | EP-35.03: moves the start of a candidate back to the premise (`premissa_em` from the engine, or the sentence before a loose connective), limited to 60 s. |
| `ui/server/services/video-suggest-entities.service.js` | EP-35.02: entities per moment checked against the speech, and grouping of close candidates that share an entity (up to 3 min). |
| `ui/server/services/video-suggest-series.service.js` | EP-35.01: a dense moment (over 4 min, up to 15 min) becomes ordered vertical parts of up to 3 min (the engine's parts when valid, else a split at sentence ends) plus a horizontal candidate, tied by a series id; the parts limit is 6 and the excess is flagged. |
| `tests/video-suggest-series.test.js` | EP-35.01 CP-01 to CP-05. |
| `tools/video-suggest-feedback.js` | EP-35.05: CLI report of the adjustments of a video folder. |
| `ui/server/services/video-suggest-select.service.js` | EP-28.03: clamp 20 s to 3 min, word snap, overlaps, minimum score, best first. |
| `ui/server/services/video-suggest-job.service.js` | EP-28.03: queue job `suggest`; replaces the pending suggested items of `recortes.json`; result `{ kept, leftOut }`. |
| `ui/server/controllers/video-suggest.controller.js` | EP-28.03: `POST .../video/:id/suggest`, `GET .../video/:id/reactions`, `GET /api/video/suggest/engines`, `GET /api/video/suggest/games`; the POST takes optional `game` (EP-35.06). |
| `tests/video-suggest.test.js`, `tests/video-suggest-http.test.js`, `tests/video-reactions.test.js` | EP-28.03 CP-01 to CP-10. |
| `ui/server/services/video-batch.service.js` | EP-28.05: `trabalho/lote.json` (`video-batch@1`) read and written atomically, `planBatch` (stale_clips, no_clips; accepted clips only), clip folder name and the render request of one clip. |
| `ui/server/services/video-platform-split.service.js` | EP-35.07: splits a clip past the limit of a vertical destination into the fewest parts (max 6), at sentence ends; `POST .../clips/plan` shows them. |
| `ui/server/services/video-crop-keys.service.js` | EP-37.05: frame position keys `cropKeys` (validation, ffmpeg expression, curve, keys per part). |
| `tests/video-crop-keys.test.js` | EP-37.05: CP-01 to CP-07. |
| `tests/video-platform-split.test.js` | EP-35.07: CP-01 to CP-08. |
| `tests/video-destinos-multiplos.test.js` | EP-37.03: list of destinations per clip (strict validation, crop saved), one batch output per destination, crop offset in the filter and in `video-edit@1`. |
| `ui/server/services/video-batch-job.service.js` | EP-28.05: runner of the job kind `clips`: renders each accepted clip into `saida/recortes/<folder>/` with its check; a failure does not stop the rest; cancel marks the rest `cancelled`. `seam` swaps the render and check in tests. |
| `ui/server/controllers/video-batch.controller.js` | EP-28.05: `POST` `.../video/:id/clips/render` `{ rev }` (202, job and batch) and `GET` `.../clips/batch` (items with the computed `approved`, no snapshot) and `POST` `.../clips/batch/retry` `{ clipIds? }` (202; `video_busy`, `nothing_to_retry`, `unknown_clip`). |
| `ui/server/services/video-batch-retry.service.js` | EP-28.05: `planRetry`: the clips in `error` or `cancelled` (all or the given ids) from the approved snapshot kept in `lote.json`. |
| `ui/server/services/video-batch-view.service.js` | EP-28.05: what the panel gets of a batch: no snapshot, plus `approved` per item computed from the file hash. |
| `ui/server/db/migrations/029-video-jobs-kind-free.js` | Rebuilds `video_jobs` without the CHECK on `kind` (validated in `video-queue.service.js`); status CHECK, rows and indexes are kept. |
| `tests/video-batch.test.js`, `tests/video-batch-http.test.js` | EP-28.05 CP-01 to CP-09. |
| `tests/video-batch-retry.test.js` | EP-28.05 retry route (CP-04 and CP-05 follow-ups). |
| `docs/features/video-marcacao/`, `docs/features/video-lote/`, `docs/features/video-sugestao/` | Dossiers of EP-28.04, EP-28.05 and EP-28.03. |
