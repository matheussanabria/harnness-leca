---
feature: video-cortes-em-serie
story: EP-35.01
route: completa
updated: 2026-12-02
---
# video-cortes-em-serie: a dense moment becomes ordered vertical parts and a horizontal clip

Started on 2026-12-02 after the EP-35.02 merge, at the person's request. Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.01-cortes-em-serie.md`. The person chose to follow the NotebookLM suggestions (reference in `referencia-notebooklm.md`): horizontal up to 15 min, parts in order with gaps allowed, each vertical part up to 3 min.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | Criteria CP-04 to CP-06 added, RF1 to RF4 rewritten with the decisions |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-05 automatic; CP-06 manual (the person rates the series against the 5 packs) |
| Prototype (prototype) | skipped | Data side only: the part badge and the linked horizontal item in the list are the UI part, still pending | | Needs its own prototype and approval |
| Modeling (modeling) | skipped | Pure functions and optional fields over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-series.service.js`, `video-suggest-select.service.js`, `video-suggest-prompt.service.js`, `video-suggest-job.service.js`, `video-clips.service.js` | |
| Tests (tests) | done | | `tests/video-suggest-series.test.js` | 5 new pass; the suggest, clips and multi destination suites (68 tests) and the BDD traceability pass |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | pending | | branch `feat/ep-35-01-serie` | Not merged: awaiting the person approval |

## Decisions
- Dense means over 4 min. From 3 to 4 min a moment is still one clip, trimmed as before, so a clip a few seconds over the limit does not become a series with a short horizontal one.
- The engine may list `partes` (seconds and a hook title). A part outside the moment, overlapping the one before, shorter than 20 s once snapped, or not a number is dropped; a part over 3 min is split again and its title tagged "(parte n de m)". Without a valid list the split is local: sentence ends near an even share, never inside a word.
- The horizontal candidate has the whole moment and the target `youtube`; the parts keep the target of the request. They share `suggestion.seriesId`; a part has `part` and `parts`, the horizontal one only `parts`. `partsLeftOut` flags parts beyond the limit of 6.
- The entity grouping of 35.02 now joins up to 15 min, so a group over 3 min becomes a series instead of staying as separate candidates.
- The premise pull back (35.03) applies to the start of the whole moment, so the first part starts at the premise.

## Pending
- The list in the panel does not show the part number or tie the horizontal item to its parts yet.
- CP-06: the person rates the series from a real run on os-socios-genios against the 5 packs.
- The prompt asks for `partes`; whether the model follows it is unmeasured until that run.
