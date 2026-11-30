---
domain: backend
module: video
feature: video-contracts
summary: video-edit@1 and captions@1 pure validators and their dossier (EP-27.01, ADR-021).
paths: [ui/server/services/video-schema*.js, tests/video-schema.test.js, docs/features/video-edit-contrato/**, docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md]
keywords: [video, video-edit, captions, validator, contract, schema, adr-021, EP-27]
updated: 2026-11-26
---
# Recorded-video contracts

Rules and rationale: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md`. All validators are pure (no I/O).

| File | Responsibility |
|---|---|
| `ui/server/services/video-schema.service.js` | `validateVideoEdit`: allow-listed keys, fps, size, relative paths, cuts (auto-silence or manual keep), captions, overlays, music, style, and the configurable duration limit (default 30 min, capped at 6 h). |
| `ui/server/services/video-schema-captions.js` | `validateCaptions`: `captions@1` language, layout, highlight and ordered words with ms timing; markup rejected, small overlaps are warnings. |
| `ui/server/services/video-schema-common.js` | Shared helpers: unknown-key check, relative path check (no `..`, absolute, drive or backslash), size check, unsafe-text pattern. |
| `tests/video-schema.test.js` | CP-01 to CP-09 for both validators. |
| `docs/features/video-edit-contrato/` | Dossier: BDD (`02-bdd.feature`) and `_status.md`. |
