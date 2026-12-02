---
feature: video-inicio-premissa
story: EP-35.03
route: completa
updated: 2026-12-02
---
# video-inicio-premissa: the start of a suggested clip goes back to the premise

Started on 2026-12-02 right after the EP-35.04 merge, at the user's request. Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.03-inicio-com-premissa.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-04 automatic, CP-05 manual (trecho 5 of the live) |
| Prototype (prototype) | skipped | No new visual element: `pulledBackMs` is data only | | Showing how much a clip went back needs its own prototype |
| Modeling (modeling) | skipped | Small pure functions over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-premise.service.js` | |
| Tests (tests) | done | | `tests/video-suggest-premise.test.js` | 5 new pass; full suite 3839 tests, 3 fail under load (menu CP-06, CP-08, project-meta CP-09) and all pass alone |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | done | | branch `feat/ep-35-03-premissa` | Not merged yet: awaiting the person approval |

## Decisions
- The engine says where the premise starts (`premissa_em`, seconds); the code moves the start there, on a word start. A premise after the start, negative, not a number, or more than 60 s back is ignored.
- Without a valid premise, a clip whose first word is a loose connective ("entao", "isso", "ele", "mas", "e"...) goes back to the start of that sentence, up to three sentences, within the 60 s limit. A clip that does not start on a connective stays where it is (no change for the clips that were already fine).
- A sentence ends at `.`, `!`, `?` or a pause over 1.2 s, the same rule as the lines of the prompt.
- RF3: the pull back runs before the clamp, so the 3 min cap still holds and the end yields (the clamp keeps the start of a long window). The 35.01 series is not needed for this.
- `pulledBackMs` is the difference between where the clip would start without the premise and where it starts, stored in the suggestion; the server keeps the stored value on a save, like the proposed span. The proposed span of 35.05 already holds the pulled back start, so the adjustment measure compares the person against the final proposal.
- The panel does not show `pulledBackMs` yet.
