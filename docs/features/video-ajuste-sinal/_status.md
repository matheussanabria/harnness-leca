---
feature: video-ajuste-sinal
story: EP-35.05
route: completa
updated: 2026-12-02
---
# video-ajuste-sinal: the person's adjustment of a suggested clip as a signal

Started on 2026-12-02 after the user approved the EP-35 order (35.05 first). Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.05-ajuste-da-pessoa-como-sinal.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-05, all automatic |
| Prototype (prototype) | skipped | No new visual element: the report is a CLI | | |
| Modeling (modeling) | skipped | Small pure functions over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-feedback.service.js`, `tools/video-suggest-feedback.js` | |
| Tests (tests) | done | | `tests/video-suggest-feedback.test.js` | 6 new pass; full suite 3770 of 3773: the index verifier (fixed: total 161/251) and 2 menu browser tests that pass alone on main and here, so load flakiness |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | pending | | | |

## Decisions
- The adjustment is derived (current span minus the proposed span the suggestion keeps), not stored a second time: no copy to drift. This replaces the "guardar junto ao clip" of RF2.
- Server side, `saveClips` restores the proposed span of a stored suggestion, so a client that drops or edits it cannot erase the measure.
- RF4: the prompt accepts an optional `examples` list (times only) and `pickExamples` returns nothing without `consent === true`. No screen asks for consent yet, so the suggestion job does not pass examples; wiring it is a later step.
- RF5 (import the 1 to 5 grade) is not done here; it needs a clip identity that the blind review page does not have.
