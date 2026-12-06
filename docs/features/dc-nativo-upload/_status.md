---
feature: dc-nativo-upload
story: US-1796583086089-72530
route: completa
updated: 2026-12-06
---
# dc-nativo-upload: Button to attach a .dc.html and convert it to a native prototype

Builds on dc-para-nativo (CLI importer, merged). Same importer, now reachable from the Artefatos de design panel.

## Modeling
- Client: `design-artifacts-convert.js` adds the button `#artifactConvertDc` (accept `.html,.htm`, 25 MB) beside "Importar arquivos"; sends raw bytes to the endpoint and prints one status line (created id, screens, static elements, warnings).
- Route: `POST /api/project/:slug/design/prototypes/convert-dc-native?name=` in `design.routes.js`; controller checks `postOk` before reading the body.
- Service: `dc-native-upload.service.js` saves to `design/prototypes/<id>.dc.html`, calls `importArtifactForInspection`, then `importDcAsNative` with `<id>-nativo`. Id collisions add a numeric suffix to all three names. Not DC: 415 and nothing is written. Conversion failure: 422; the saved file and inspection copy stay so the CLI can retry.
- Conversion is synchronous (about 14 s for the 57Multimarcas file) and needs a local browser (Chrome or Edge), as the layout sensor does.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/dc-nativo-upload`, branch `feat/dc-nativo-upload` |
| Story (story) | done | | US-1796583086089-72530 | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-11 to CP-14 automatic, CP-15 manual |
| Prototype (prototype) | skipped | One button reusing the existing `artifact-import-button` pattern in the same toolbar; no new layout | | user to confirm |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/dc-native/dc-native-upload.service.js`, `ui/server/controllers/dc-native.controller.js`, `ui/public/js/modules/design-artifacts-convert.js` | |
| Tests (tests) | done | | `tests/dc-native-upload.test.js` | 5 tests; end to end with the real 57Multimarcas .dc.html in a temp project: 9 screens, 14 s |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | waits for user approval |
