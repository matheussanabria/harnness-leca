---
feature: video-composicao
story: EP-27.07
route: completa
updated: 2026-11-27
---
# video-composicao: final video with cuts, captions and sound

Scope of this delivery: the command-line core. The job queue with one job per project and the upload and download routes are NOT built yet; the story stays open until they are.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: the story depends on 27.06, whose ledger status is still open |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.07-composicao-render-job.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-10 |
| Prototype (prototype) | skipped | Sem elemento visual novo | | the look of the captions was approved in 27.06 |
| Modeling (modeling) | done | | `../../harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` | 27.07 notes: `fit` key, `caption-states@1` use, `render.json` |
| Development (dev) | open | | `ui/server/services/video-render.service.js`, `video-compose-plan.service.js`, `video-timeline.service.js`, `tools/video-render.js` | core done; queue and routes missing |
| Tests (tests) | open | | `tests/video-render.test.js` | CP-01 to CP-10 pass; queue and route tests missing |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
