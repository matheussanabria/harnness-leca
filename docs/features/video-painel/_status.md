---
feature: video-painel
story: EP-27.11
route: completa
updated: 2026-11-28
---
# video-painel: screen of the video editor

The user accepted the prototype on 2026-11-28, with approval by a button (needs "Assisti ao vídeo inteiro") and word correction. Page `/video`, manifest entry "Editor de vídeo" (project scope). The side menu lists it (commit fc10216).

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | no claim: depends on 27.09, still open in the ledger |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-27-edicao-video-gravado/27.11-painel-react.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-08 automatic, CP-09 to CP-13 in the browser run |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-28 |
| Modeling (modeling) | skipped | Sem contrato novo de arquivo | | routes only; files are the ones of 27.01 to 27.09 |
| Development (dev) | done | | `ui/web/src/islands/video/`, `ui/web/src/features/video/`, `ui/public/video.html`, `ui/server/controllers/video-panel.controller.js` | |
| Tests (tests) | done | | `tests/video-panel.test.js`, `tests/video-panel-model.test.js`, `scripts/e2e-video.js` | e2e with synthetic speech: upload, transcribe, cut, render, approve; screenshots in `evidence/real-*.png` |
| Review (review) | done | | `tests/video-panel.test.js` | code review of 2026-11-28: 3 important findings fixed (job fields, concurrent edits, check freshness) plus the nits; web approval documented in ADR-021 |
| Commit and PR (commit-pr) | done | | | on main; latest commit on these paths: 07b5aa3 |
