---
feature: video-perfil-jogo
story: EP-35.06
route: completa
updated: 2026-12-06
---
# video-perfil-jogo: game profile in the suggestion request

Started on 2026-12-06. Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.06-perfil-de-jogo-no-pedido.md`. The person chose a "Jogo" selector in the suggest dialog (option 1), default "Nenhum".

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | worktree `.claude/worktrees/video-game-profile`, branch `feat/video-game-profile` |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic, CP-10 manual |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the person on 2026-12-06 |
| Modeling (modeling) | skipped | Small pure functions over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-{game,game-prompt,score}.service.js`, `video-suggest-prompt.service.js`, `video-suggest-job.service.js`, `ui/server/controllers/video-suggest.controller.js`, `ui/web/src/islands/video/GameField.tsx`, `SuggestDialog.tsx` | `category` was already a stored suggestion key; notes, priority and the visual flag go into `reason` |
| Tests (tests) | done | | `tests/video-suggest-game.test.js` | CP-01 to CP-09; full suite 4344 tests, 0 failures. CP-10 (manual) not yet checked in a real browser |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
