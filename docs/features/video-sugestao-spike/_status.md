---
feature: video-sugestao-spike
story: EP-28.10
route: spike
updated: 2026-11-30
---
# video-sugestao-spike: Rules, local Ollama or a cheap external model to suggest clips

Started on 2026-11-30. Spike: scripts only in `tools/video-spike/`, no product code.

## Plan (decided with the user on 2026-11-30)
- **Input**: the real transcription of a 1 h 59 min gameplay live (`projects/harness-leca/video/demo-legendas/trabalho/transcricao.json` and `indice.json`, 6811 words, about 57 words per minute). Little speech, so reactions matter.
- **Modes** (each returns its top N clips of 30 to 90 s with a one-line reason):
  - A. Local text rules (instant, no model).
  - A+. The same rules plus audio loudness peaks from ffmpeg (experimental; the user said "maybe, let us test").
  - B. Local Ollama, `qwen3.5:4b` (already installed; CPU only on a Ryzen 5 7430U with 15 GB).
  - C. A cheap-quota external model through the engines layer (`tools/lib/engines/`), text only, never audio. The user asked for this comparison ("is a cheap-quota model better or worse than the local one"), which is the consent for sending the transcript text of this public live.
- **Measures**: wall time per hour of content and memory peak per mode; for C, cost only from the provider's official pricing page with link and date.
- **Quality (blind)**: N = 5 per mode, fixed before the review. All clips are merged, overlapping ones are joined, the order is shuffled and the mode is hidden. The user watches each clip on a local review page and marks it good or not. Acceptance rate per mode = good / reviewed.
- **Deliverable**: `relatorio.md` with numbers, method, limits and one recommendation for EP-28.03.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-10-spike`, branch `spike/ep28-10-sugestao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.10-spike-modo-de-sugestao.md` | |
| BDD (bdd) | skipped | Spike sem codigo de produto | | acceptance is the report |
| Prototype (prototype) | skipped | Pagina de revisao e ferramenta de medicao, nao tela do produto | | |
| Modeling (modeling) | done | | `_status.md` | section Plan above |
| Development (dev) | done | | `tools/video-spike/` | two rounds; scripts only, no product code |
| Tests (tests) | skipped | Spike: a medicao e o resultado | | |
| Review (review) | done | | `relatorio.md` | blind review by the user, both rounds: no clip viral |
| Commit and PR (commit-pr) | done | | | merged to main on 2026-11-30 with the report |
