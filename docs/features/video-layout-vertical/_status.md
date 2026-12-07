---
feature: video-layout-vertical
story: EP-37.06
route: completa
updated: 2026-12-06
---
# video-layout-vertical: vertical layouts (frame, whole game, facecam over game)

Started on 2026-12-06 at the user's request ("expandir o frame para ver mais conteudo", "facecam do streamer dentro do frame"; the facecam usually sits in the middle of the screen, on the right). Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.06-layouts-do-vertical.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-layout-vertical`, branch `feat/video-vertical-layout` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-07 and CP-09 automatic, CP-08 manual; revised on 2026-12-07 |
| Prototype (prototype) | done | | `03-prototype.html` | approved on 2026-12-07 (small corner facecam); frame shape, border and corners added at the same request |
| Modeling (modeling) | skipped | Optional fields over the contract of 37.03 | | |
| Development (dev) | done | | `ui/server/services/video-facecam.service.js`, `video-compose-plan.service.js`, `video-clips.service.js`, `video-batch.service.js`, `video-render-request.service.js`, `video-schema.service.js`, `ui/web/src/features/video/layout.ts`, `ui/web/src/islands/video/LayoutPanel.tsx`, `LayoutPreview.tsx`, `FacecamBox.tsx`, `ClipEditor.tsx` | Checked with two real ffmpeg renders of a test source: circle with a yellow border in the top bar of Jogo inteiro, rounded square with a white border over the game in Quadro. The facecam window is not tied to the crop keys; Jogo inteiro drops cropX and cropKeys when chosen |
| Tests (tests) | done | | `tests/video-layout.test.js`, `tests/video-layout-ui.test.js` | CP-01 to CP-07 and CP-09; full suite 4378 tests, 0 failures. CP-08 (manual) not yet checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
