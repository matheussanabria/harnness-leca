---
feature: video-editor-card
story: EP-37.01 a EP-37.04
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
| BDD (bdd) | pending | Waits for the prototype approval | | |
| Prototype (prototype) | done | | `03-prototype.html` | Working prototype of the four requests, with demo data and no video; awaiting the person approval |
| Modeling (modeling) | pending | Needs the decision on the multi destination contract | | |
| Development (dev) | pending | | | |
| Tests (tests) | pending | | | |
| Review (review) | pending | | | |
| Commit and PR (commit-pr) | pending | | | |

## Decisions
- The four requests became four stories; 37.01 (steps of 5 s and 10 s) is small and can ship alone.
- Pending decision for the person: a clip with several destinations as one item with a list of destinations (the prototype shows this) or one item per destination. It changes `video-clips@1` and the batch render.
- The prototype was exercised in a real browser (nudges, tabs, destinations, handle drag, window pan, crop drag, word click): no console errors.
