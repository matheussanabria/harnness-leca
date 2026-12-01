---
feature: video-sugestao
story: EP-28.03
route: completa
updated: 2026-11-30
---
# video-sugestao: Clip suggestions in the Recortes step

Started on 2026-11-30 at the user's request, after EP-28.04 and EP-28.05 were delivered. Informed by the EP-28.10 spike (`../video-sugestao-spike/relatorio.md`): text-only suggestion did not find viral clips in a gameplay live; audio reactions are cheap and local; Claude Haiku was the fastest and cheapest external engine with sensible reasons; the local Ollama model was slow and did not discriminate. Round 3 (visual: scene changes and frames) is running; its result decides the default engine and whether frames are sent.

## Decisions from the user (2026-11-30)
- Suggestions come into the existing list as "Sugerido" items with Aceitar and Descartar (EP-28.04); nothing is rendered without acceptance (EP-28.05).
- The person chooses the engine and model of the suggestion; each choice says whether it runs on this machine or sends data out.
- Visual analysis uses frames taken from the video (not the caption PNG layer), only for candidate windows, in low resolution; the user allowed sending text, times and low-resolution frames of a public live to Claude Haiku for the spike.

## Scope for the prototype
- Reaction markers on the overview and zoom strips (local, always on), with a legend; clicking one moves the player there.
- A "Sugerir recortes" panel: engine and model selector (from the engines catalog), what is sent (text with times; optionally low-resolution frames of the candidates), a consent line when data leaves the machine, an estimate of time and cost, a run button, progress, cancel.
- Results added to the list as "Sugerido" with title, one-line reason, hook line and score; the person accepts, edits or discards; re-running replaces pending suggestions and keeps accepted ones.
- Errors: engine not installed or not logged in, no transcription yet, timeout.

## Prototype approval (2026-11-30)
Approved by the user with the five recommendations: (1) the Ollama model list comes from the installed models (`ollama list`), not a fixed list; (2) the image option stays hidden until spike round 3 shows it helps, and then only for engines that read images; (3) consent text with images: "São enviados o texto com os tempos e alguns quadros parados em baixa resolução. O áudio e o arquivo de vídeo nunca saem deste computador."; (4) 5 min timeout per analysis and, on timeout, an offer "Tentar com outro modelo" (never switching by itself); (5) only suggestions above a minimum score are shown, saying how many were left out. The real screen keeps the EP-28.04 nudges, word snap and margin on accepted clips (dropped from the prototype only for its line budget).
- **Clip length (user, 2026-11-30)**: suggested clips may last up to 3 minutes so the context is not cut; Reels and Shorts accept up to 3 min (user's research), changed in the EP-28.01 targets data.

## Modeling (2026-11-30, after spike round 3)
- **Reaction markers (local, always on)**: `ui/server/services/video-reactions.service.js` ports the round-2 spike logic (`tools/video-spike/sugestao-reacao.js`): per-second dBFS from `trabalho/audio-16k.wav` (streamed), jumps over a rolling median baseline, silence clamped, strength `forte`/`media`, kind `volume`/`grito` (zero-crossing and brightness heuristic). Cached in `trabalho/reacoes.json`, keyed like the overview cache. Route `GET /api/project/:slug/video/:id/reactions` -> `{ ok, reactions: { markers: [{ atMs, strength, kind }] } }`.
- **Engines**: `GET /api/video/suggest/engines` -> `{ ok, engines: [{ id, label, where: "local"|"remote", available, reason?, models: [{ id, label, note }], readsImages: false, soon?: true }] }`. v1 runs two engines: `claude` (models haiku, sonnet from `tools/lib/engines/catalog.json`; available when the Claude CLI responds) and `ollama` (models from `listInstalledModels` of `tools/lib/runtime/ollama-client.js`). Gemini, Codex and OpenCode are listed with `soon: true` and cannot be chosen yet.
- **Suggestion job** (kind `suggest`, validated in code since migration 029): `POST /api/project/:slug/video/:id/suggest` `{ engine, model, count: 5|10, target, consent }`. Refusals: `consent_required` (400) for a remote engine without `consent: true`; `engine_unavailable` (409); `no_transcription` (404); `video_busy` (409). The runner builds 10-minute chunks of the transcription with timestamps plus the reaction markers, sends each chunk with the round-2 virality rubric (`tools/video-spike/sugestao-viral.js` is the reference) and parses JSON `{ startMs, endMs, title, hook, reason, score }`. Text with times only; audio, video and frames never leave the machine (images are out of v1). Claude is called as a bare CLI with no tools, no session, no slash commands and a scratch working directory in the OS temp dir (as in `tools/video-spike/run-claude.js`); Ollama through `generateStructured` with `think: false`. Timeout 5 min per engine call; on timeout the job ends with `engine_timeout` and the panel offers another engine. Progress `step: "trecho i de n"`.
- **Selection**: candidates are clamped to 20 s to 3 min, snapped to word edges, overlaps merged keeping the higher score; only those with `score >= minScore` (default 3, matching the spike scale where Haiku gave 2 to 6) are kept, best first, up to `count`; the result says how many were left out.
- **Writing the result**: suggestions are written into `trabalho/recortes.json` as items `origin: "suggested"`, `state: "pending"`, with an additive optional `suggestion: { title?, hook, reason, score, engine, model }` object (the clips validator accepts it). A re-run replaces pending suggested items and keeps accepted ones and manual ones; it bumps `rev` like any save. The job result carries `{ kept, leftOut }` counts only (the job view stays frozen).
- **Panel**: reaction ticks on both strips with a legend, a toggle and "Reação anterior/Próxima reação"; a "Sugerir recortes" dialog with the engine/model radio group (local first, remote second, "em breve" disabled), what is sent, the consent line and checkbox for remote engines (cleared when the engine changes), estimate, count and default destination; progress and cancel; suggested items with title, hook in quotes, reason, score "N/10" with the caption "nota da IA, não garante alcance", the engine, Aceitar/Descartar/Pré-visualizar; error states for engine not connected, no transcription and timeout.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-03-sugestao`, branch `feat/ep28-03-sugestao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.03-sugestao-de-trechos.md` | scope refined above |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 automatic, CP-11 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-30 (see above) |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/video-suggest-*.service.js`, `video-reactions.service.js`, `ui/server/controllers/video-suggest.controller.js`, `ui/web/src/islands/video/Suggest*.tsx`, `ui/web/src/features/video/suggest-model.ts` | v1 engines Claude and Ollama (others listed as em breve), text only; default Claude Haiku when available; the job view adds `kept`/`leftOut` only for kind `suggest`; suggest jobs are not persisted across restarts; one failed chunk does not stop the job; unavailable engines are disabled in the dialog |
| Tests (tests) | done | | `tests/video-reactions.test.js`, `tests/video-suggest.test.js`, `tests/video-suggest-http.test.js`, `tests/video-suggest-model.test.js` | CP-01 to CP-10 automatic; 256 video, db, host and BDD tests pass; CP-11 manual pending with the user |
| Review (review) | done | | | default engine fixed to Haiku as approved; backend map split into `docs/mapa/backend/video/video-clips.md` (size limit) |
| Commit and PR (commit-pr) | open | | | |
