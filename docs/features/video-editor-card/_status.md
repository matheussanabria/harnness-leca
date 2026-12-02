---
feature: video-editor-card
story: EP-37.01 a EP-37.04 (37.02 and 37.04 implemented here)
route: completa
updated: 2026-12-02
---
# video-editor-card: editor of a clip inside its card

Opened on 2026-12-02 from the person's feedback on the cuts panel (four requests). Epic: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/README.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the four stories of EP-37 | 37.01 is route curta, the others completa |
| BDD (bdd) | done | | `02-bdd.feature` | 37.02 and 37.04 only: CP-02, CP-03 (37.02) and CP-01 to CP-04 (37.04) automatic; CP-01 (37.02) and CP-05 (37.04) manual |
| Prototype (prototype) | done | | `03-prototype.html` | Working prototype of the four requests, with demo data and no video; awaiting the person approval |
| Modeling (modeling) | skipped for 37.02 and 37.04 | Pure functions plus components over the existing contract; the multi destination contract belongs to 37.03 | | |
| Development (dev) | done for 37.02 and 37.04 | | `ui/web/src/islands/video/ClipEditor.tsx`, `EditorZoomStrip.tsx`, `EditorText.tsx`, `useEditorPlayer.ts`, `ui/web/src/features/video/clip-editor.ts` | Branch `feat/ep-37-02-editor-card` |
| Tests (tests) | done for 37.02 and 37.04 | | `tests/video-clip-editor-model.test.js` | 7 new pass; full suite 3873 tests, 4 browser and server tests fail under load (several forks ran at once) and all pass alone; `tsc` and `vite build` pass; the editor was also run in a real browser with a test page (fake data, no video) |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | pending | | branch `feat/ep-37-02-editor-card` | Not merged: waits for the person approval |

## Decisions
- The four requests became four stories; 37.01 (steps of 5 s and 10 s) is small and can ship alone.
- Pending decision for the person: a clip with several destinations as one item with a list of destinations (the prototype shows this) or one item per destination. It changes `video-clips@1` and the batch render.
- The prototype was exercised in a real browser (nudges, tabs, destinations, handle drag, window pan, crop drag, word click): no console errors.
- 37.02 and 37.04 were built together on one branch because both change the same card and the strips. Each open card renders its own `<video>`, so a closed card loads nothing; opening a card stops the main player.
- The handle drag changes the edge live and, on release, snaps it to the nearest word (the same rule as the Palavra button); the keys use the nudge rule of 1 s and 10 s.
- Pending for the person: open a card in `/video` with a real live and check video, controls, strips and words (CP-01 of 37.02, CP-05 of 37.04).
