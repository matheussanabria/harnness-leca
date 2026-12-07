---
feature: video-enquadramento-tempo
story: EP-37.05
route: completa
updated: 2026-12-06
---
# video-enquadramento-tempo: frame position that changes along a clip

Started on 2026-12-06 at the user's request ("em 1:30 enquadramento em 38%, depois em 2 min em 50%"). Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.05-enquadramento-no-tempo.md`. The facecam usually sits in the middle of the screen, on the right (user, 2026-12-06).

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-enquadramento-tempo`, branch `feat/video-crop-keys` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-07 automatic, CP-08 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the person on 2026-12-06 |
| Modeling (modeling) | skipped | One optional list over the contract of 37.03 | | |
| Development (dev) | done | | `ui/server/services/video-crop-keys.service.js`, `video-clips.service.js`, `video-batch.service.js`, `video-platform-split.service.js`, `video-render-request.service.js`, `video-schema.service.js`, `video-compose-plan.service.js`, `ui/web/src/features/video/crop-keys.ts`, `ui/web/src/islands/video/CropKeysPanel.tsx`, `CropFrame.tsx`, `ClipEditor.tsx` | Checked with a real ffmpeg render of a test source (position changes at 1 s, 3 s and 7 s). Keys past the end of a shortened clip are dropped before saving. Dragging the frame moves the key in force at the player time. Keys apply to every vertical destination of the clip, the same as the fixed crop |
| Tests (tests) | done | | `tests/video-crop-keys.test.js`, `tests/video-crop-keys-ui.test.js` | CP-01 to CP-07; full suite 4366 tests, 0 failures. CP-08 (manual) not yet checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
