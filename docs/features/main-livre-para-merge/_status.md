---
feature: main-livre-para-merge
story: EP-36.07
route: completa
updated: 2026-12-05
---
# main-livre-para-merge: main stays free for merges across parallel chats

Story: `../../harness-evolution/02-epics/EP-36-governanca-repositorio/36.07-main-livre-para-merge.md`.

Deviation from the story: the edit hook also accepts edits while a merge is in progress in the main checkout, so conflicts can be resolved there.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-07 automatic, CP-08 manual |
| Prototype (prototype) | skipped | Sem elemento visual novo | | |
| Modeling (modeling) | done | | section 5 of the story | |
| Development (dev) | done | | `tools/lib/main-guard/` | |
| Tests (tests) | open | | `tests/main-guard.test.js` | CP-01 to CP-07 pass; full suite 4195 pass, 1 browser test failed and passed alone (10/10); CP-08 pending |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | done | | | Commit and merge approved by the person on 2026-12-05 |
