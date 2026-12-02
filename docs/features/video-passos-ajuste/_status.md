---
feature: video-passos-ajuste
story: EP-37.01
route: curta
updated: 2026-12-02
---
# video-passos-ajuste: steps of 5 s and 10 s in the clip edge adjustment

Started on 2026-12-02 in parallel with the other EP-37 stories. Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.01-passos-de-5-e-10-segundos.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-03, all automatic |
| Prototype (prototype) | done | | `../video-editor-card/03-prototype.html` | The approved prototype of the epic shows the six buttons |
| Modeling (modeling) | skipped | Dispensada na rota curta | | |
| Development (dev) | done | | `ui/web/src/features/video/nudge-steps.ts`, `ui/web/src/islands/video/ClipNudges.tsx` | |
| Tests (tests) | done | | `tests/video-nudge-steps.test.js` | 3 new pass with the clips model tests (15); `npm run types:web` clean |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | pending | | | Awaiting the person approval to merge |

## Decisions
- One list (`NUDGE_SECONDS`) drives the buttons, their accessible names and the tests, so a step is added in one place.
- The limits are the ones `nudge` already had (one second of clip kept, nothing outside the video); only the step sizes are new.
