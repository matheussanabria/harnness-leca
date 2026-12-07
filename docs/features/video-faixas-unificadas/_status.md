---
feature: video-faixas-unificadas
story: EP-37.08
route: completa
updated: 2026-12-07
---
# video-faixas-unificadas: one draggable timeline under the video

Started on 2026-12-07 after the user tested the editor (eight asks: draggable playhead, draggable Faixa geral window, draggable key lines, broken % field, one unified strip, strips under the video, collapsible transcript, fullscreen preview). Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.08-faixas-unificadas.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-faixas-unificadas`, branch `feat/video-unified-strips` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03 automatic, CP-04 to CP-09 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved on 2026-12-07 ("seguir") |
| Modeling (modeling) | skipped | Interface only, no contract change | | |
| Development (dev) | done | | `EditorZoomStrip.tsx`, `TimelineStrip.tsx`, `CropKeysPanel.tsx`, `EditorText.tsx`, `ClipEditor.tsx`, `ReelsPreview.tsx`, `crop-keys.ts`, `clip-editor.css`, `reels-preview.css` | Keyboard on the lines added (RF8). The preview canvas grew to 360 x 640 for fullscreen |
| Tests (tests) | done | | `tests/video-unified-strips.test.js` | CP-01 to CP-03 pass; CP-04 to CP-09 are manual and were not checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
