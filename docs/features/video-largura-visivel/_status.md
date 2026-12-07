---
feature: video-largura-visivel
story: EP-37.07
route: completa
updated: 2026-12-07
---
# video-largura-visivel: continuous visible-width control for the vertical

Started on 2026-12-07 at the user's request ("nao e bem modo jogo, o que devemos conseguir controlar e a proporcao horizontal"; answer: visible width of the game, 32% to 100%). Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.07-largura-visivel-do-vertical.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-largura-visivel`, branch `feat/video-visible-width` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-07 automatic, CP-08 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved on 2026-12-07 |
| Modeling (modeling) | skipped | Optional field over the contracts of 37.03 and 37.06 | | |
| Development (dev) | done | | `ui/server/services/video-view.service.js`, `video-compose-plan.service.js`, `video-clips.service.js`, `video-batch.service.js`, `video-render-request.service.js`, `video-schema.service.js`, `ui/web/src/features/video/layout.ts`, `LayoutPanel.tsx`, `LayoutPreview.tsx`, `CropFrame.tsx`, `ClipEditor.tsx` | Real ffmpeg render with view 0.6 at the far right checked visually: 60% of the width, band of 1012 px centred, black bars. `layout: fit` stays valid and means view 1 |
| Tests (tests) | done | | `tests/video-visible-width.test.js`, `tests/video-visible-width-ui.test.js` | CP-01 to CP-07 pass; CP-08 (manual) not checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
