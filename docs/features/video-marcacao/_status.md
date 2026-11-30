---
feature: video-marcacao
story: EP-28.04
route: completa
updated: 2026-11-30
---
# video-marcacao: Manual marking of clips on the screen

Started on 2026-11-30. The user reordered EP-28 after the EP-28.10 spike: no suggestion mode found viral clips in a real gameplay live, so manual marking (28.04) and batch clips (28.05) come before the automatic suggestion (28.03). The suggestion becomes a helper later.

## Context for the prototype
- Real input: a 1 h 59 min gameplay live, 6811 words, 859 sentences (`trabalho/indice.json`), about 57 words per minute; long stretches without speech.
- Output of a mark: one clip of 15 s to 30 min (output limit `HARNESS_VIDEO_MAX_DURATION_S`) with a destination of EP-28.01 (Reels, TikTok, Shorts, YouTube), an editable title and a preview of the stretch.
- Marks snap to word edges with an adjustable margin; a mark in a stretch without speech keeps the player time.
- The list must later also hold suggested candidates (28.03), so each item has a source: manual or suggested.

## Prototype approval (2026-11-30)
Approved by the user with: the narrow layout at 320 px with a smaller type scale; a clip over the destination limit only warns; a zoom window on the timeline; suggested clips get "Aceitar" and "Descartar" (used when 28.03 arrives).

## Modeling
- **Clip list file** `trabalho/recortes.json`, contract `video-clips@1`: `{ schema, source, rev, items: [{ id, origin: "manual" | "suggested", state: "pending" | "accepted", startMs, endMs, target, title }] }`. `rev` grows on every save; a save with an old `rev` is refused with `stale_clips` (409), like the other optimistic writes. At most 200 items, title up to 120 characters, `target` one of the EP-28.01 ids. `startMs < endMs <= source duration`. Warnings (over or under the destination range, overlap) are computed, never stored and never block.
- **Server**: `ui/server/services/video-clips.service.js` (read, validate, write atomically with a temp file and rename) and `ui/server/services/video-clips-overview.service.js` (speech density from the words and loudness from `trabalho/audio-16k.wav`, in 5 s buckets, streamed, cached in `trabalho/visao-geral.json` and rebuilt when the WAV or the transcription changes). Routes in a new `ui/server/controllers/video-clips.controller.js`: `GET` and `POST /api/project/:slug/video/:id/clips`, `GET /api/project/:slug/video/:id/overview`. Same-origin guard on `POST`, like every other video write, so `ui/server.js` needs no new method; answers carry no absolute paths.
- **Pure rules** shared by the panel, in `ui/web/src/features/video/clips-model.ts`: `snapToWords(ms, words, marginMs, toleranceMs = 1000)` (the nearest word edge plus the margin; no word within the tolerance keeps the player time), `clipFromWords(i, j, words, marginMs)`, `clipWarnings(clip, target, others)`, `zoomWindow(centerMs, levelMs, totalMs)` (levels 2 h or all, 30 min, 10 min, 2 min, clamped to the source) and `acceptSuggested` and `discard`.
- **Panel**: a new step "Recortes" between "Transcrever" and "Cortes e legenda" (6 steps), available once the video is transcribed. Real `<video>` from the existing source route with range requests; overview strip and zoom strip; transcript with words from the existing words route; list of clips with destination, title, nudges, preview, remove. Saves with a short debounce. "Aprovar lista e gerar N recortes" shows the summary with the warnings; the generation itself is EP-28.05, so the dialog says so.
- Out of scope: generating the clips (28.05), the suggestions themselves (28.03).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-04-marcacao`, branch `feat/ep28-04-marcacao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.04-marcacao-manual.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic, CP-11 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-30 with 4 adjustments (see above) |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/video-clips*.service.js`, `ui/server/controllers/video-clips.controller.js`, `ui/web/src/features/video/clips-*.ts`, `ui/web/src/islands/video/Clip*.tsx` | deviations: the server had no optimistic-write pattern, so `rev` + `stale_clips` was defined here; a transcribed video still opens on Cortes e legenda with a Recortes switch above it (the browser run of EP-27.11 expects that screen); the transcript draws about 9 minutes of words around the playhead; touch screens mark with I/O, no drag |
| Tests (tests) | done | | `tests/video-clips-model.test.js`, `tests/video-clips.test.js`, `tests/video-clips-overview.test.js` | CP-01 to CP-10 automatic; 205 video, db and BDD tests pass; CP-11 (browser at 1280 and 320 px) pending with the user |
| Review (review) | done | | | saving uses POST like the other video writes, so `ui/server.js` is unchanged; clips.css split to stay under 300 lines |
| Commit and PR (commit-pr) | done | | | commit 9606364, merged to main on 2026-11-30; CP-11 (browser at 1280 and 320 px) stays pending with the user |
