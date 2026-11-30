---
feature: video-ferramentas
story: EP-27.09
route: completa
updated: 2026-11-28
---
# video-ferramentas: agent tools, skill and human approval

Delivered through the command line, so the project chat engines can use it through the `video-editor` skill. Not built: the two tools inside the in-app tool-tag loop (it belongs to the Atelier and has no video context) and a visual approval screen (27.11). Where the in-app tools should live is a user decision.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.08, still open in the ledger |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.09-ferramentas-agente-skill.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-06 automatic, CP-07 manual |
| Prototype (prototype) | skipped | Sem elemento visual novo | | terminal only |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | new file contract `video-approval@1`, see the 27.09 notes |
| Development (dev) | open | | `ui/server/services/video-tools*.service.js`, `video-approval.service.js`, `tools/video-edit.js`, `tools/video-approve.js` | in-app chat wiring not built |
| Tests (tests) | open | | `tests/video-tools.test.js` | CP-07 not run with a real chat |
| Review (review) | done | | `../../../tests/video-review-fixes.test.js` | code review of 2026-11-28: 10 findings, all fixed |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: ea64b8d |
