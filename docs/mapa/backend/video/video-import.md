---
domain: backend
module: video
feature: video-import
summary: Import of a recording on disk into bruto/ without upload: roots, path checks, hard link or copy (EP-28.08).
paths: [ui/server/services/video-import-job.service.js, ui/server/controllers/video-import.controller.js, ui/server/services/video-import*.service.js, tools/video-import.js, tests/video-import*.test.js, docs/features/video-importacao/**]
keywords: [video, import, importacao, hard link, copy, roots, HARNESS_VIDEO_IMPORT_ROOTS, origem.json, EP-28]
updated: 2026-11-30
---
# Video import

| File | Responsibility |
|---|---|
| `docs/features/video-importacao/` | Dossier of EP-28.08: modeling, BDD and the panel prototype. |
| `ui/server/services/video-import-roots.service.js` | Reads HARNESS_VIDEO_IMPORT_ROOTS into real folders (with warnings), `isInside` by path.relative, `ImportError`. |
| `ui/server/services/video-import-check.service.js` | Validates a path before reading it: roots, real path, regular file, video extension, free name, then the probe (injectable). |
| `ui/server/services/video-import-transfer.service.js` | Hard link or streaming copy (progress, AbortSignal, temp cleanup), writes `trabalho/origem.json`, background sha256. |
| `tools/video-import.js` | CLI `node tools/video-import.js <projeto> <id> <caminho absoluto> [--name]`; Ctrl+C cancels and removes the partial copy. |
| `tests/video-import.test.js` | CP-01, CP-02, CP-03, CP-07, CP-08: link, EXDEV copy, cancel, name collision, hash. |
| `tests/video-import-security.test.js` | CP-04, CP-05, CP-06, CP-09: escapes (.., links, sibling prefix), file type, probe, roots off. |
| `ui/server/services/video-import-job.service.js` | Queue job kind `import`: runs the check again, then the transfer with progress (`copy`/`link`); result `{ output, method, sizeBytes }`. |
| `ui/server/controllers/video-import.controller.js` | `POST /api/project/:slug/video/:id/import`: body check, `checkImport` first (codes to statuses, `roots` on 403), 409 `video_busy`, enqueue, 202. |
| `tests/video-import-panel.test.js` | CP-11, CP-12, CP-13: route and job, errors, state `origin` without path, migration 028. |
