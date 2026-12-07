---
feature: video-fundo-desfocado
story: EP-37.09
route: completa
updated: 2026-12-07
---
# video-fundo-desfocado: blurred backdrop and the Instagram simulation

Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.09-fundo-desfocado-e-simulacao.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-fundo-desfocado`, branch `feat/video-blur-backdrop` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 and CP-02 automatic, CP-03 and CP-04 manual |
| Prototype (prototype) | skipped | The user pointed to the existing Atelier prototype `template-instagram/screens/reels.html` (project canais-dark) as the design | | |
| Modeling (modeling) | skipped | No contract change | | |
| Development (dev) | done | | `video-compose-plan.service.js`, `draw-vertical.ts`, `InstagramSim.tsx`, `instagram-sim.css`, `ReelsPreview.tsx`, `compose-preview.ts` | Real ffmpeg render checked; the simulation checked in headless Chrome with a test page (not inside the app, no real fullscreen) |
| Tests (tests) | done | | `tests/video-visible-width.test.js`, `video-layout.test.js`, `video-render.test.js`, `video-review-fixes.test.js`, `video-compose-preview.test.js` | Tests that asserted black bars were rewritten for the backdrop |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
