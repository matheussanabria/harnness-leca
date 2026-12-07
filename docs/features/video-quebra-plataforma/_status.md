---
feature: video-quebra-plataforma
story: EP-35.07
route: completa
updated: 2026-12-06
---
# video-quebra-plataforma: split a clip by the limit of each destination

Started on 2026-12-06 at the user's request (Reels 3 min splits into three TikTok parts of 60 s). Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.07-quebra-pelo-limite-da-plataforma.md`. Framing over time, expand mode and facecam inside the frame are separate stories, after this one.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-quebra-plataforma`, branch `feat/video-platform-split` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08 automatic, CP-09 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the person on 2026-12-06 |
| Modeling (modeling) | skipped | Reuses `splitSpan` of the 35.01 and the destinations of the 37.03 | | |
| Development (dev) | done | | `ui/server/services/video-platform-split.service.js`, `video-batch.service.js`, `ui/server/controllers/video-batch.controller.js`, `ui/web/src/features/video/platform-split.ts`, `ui/web/src/islands/video/PlatformOutputs.tsx` | Deviations: the divisions use their own cut (fewest parts), because the 35.01 `splitSpan` keeps 10% slack and gave 4 parts for 170 s; the card shows the count and the limit, not the length of each part (the exact cuts depend on the sentences and come from `POST .../clips/plan`) |
| Tests (tests) | done | | `tests/video-platform-split.test.js`, `tests/video-platform-split-ui.test.js` | CP-01 to CP-08; full suite 4354 tests, 0 failures. CP-09 (manual) not yet checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
