---
feature: video-importacao
story: EP-28.08
route: completa
updated: 2026-11-30
---
# video-importacao: Importar gravacao do disco sem upload

Started on 2026-11-30, delivered on main the same day in two parts: part 1 (service and CLI, no screen) and part 2 (panel entry, after the prototype is approved, CP-10).

## Modeling
- **Roots** (`ui/server/services/video-import-roots.service.js`): `HARNESS_VIDEO_IMPORT_ROOTS` is a list separated by `;` (Windows) or the platform `path.delimiter`. Each root must be an absolute folder that exists; invalid entries are ignored with a warning. Empty or missing variable: every import is refused with `import_disabled` and an instruction to set the variable (CP-09).
- **Validation** (`ui/server/services/video-import-check.service.js`), before any read of the content: `fs.realpathSync.native` of the file and of each root, then the real file path must be inside a real root (compare with `path.relative`, case-insensitive on Windows). This refuses `..` and links that point outside (CP-04, CP-05). Then it must be a regular file with a video extension (`.mp4 .mov .mkv .webm`); then the probe (`probeFile`) confirms it is a video with the EP-28.07 source limits (CP-06). Errors: `outside_roots`, `not_a_file`, `not_a_video`, plus the probe codes.
- **Name in `bruto/`**: the original file name, checked with the same rule as the upload (`targetOf`), or `--name` to choose another. An existing name is refused with `file_exists` and the existing file is never touched (CP-07).
- **Transfer** (`ui/server/services/video-import-transfer.service.js`): `fs.linkSync` (hard link) first (CP-01). On `EXDEV` (another volume) or `EPERM`/`ENOTSUP`, streaming copy to `bruto/<name>.<pid>.tmp` with `onProgress({ copiedBytes, totalBytes, percent })` and an `AbortSignal`; at the end rename to the final name with an exclusive check; on error or cancel the temp file is removed (CP-02, CP-03).
- **Origin** (`trabalho/origem.json`, written by the transfer service): `{ schema: "video-origin@1", originalPath, sizeBytes, modifiedAt, importedAt, method: "hardlink" | "copy", name, sha256: null }`. The sha256 is computed after the file is in `bruto/` and written when it finishes (`sha256` and `hashedAt`); the source is usable before that (CP-08). `originalPath` is local data in the project folder and never goes to the panel answers.
- **CLI** (`tools/video-import.js <project> <video-id> <absolute path> [--name <file>]`): prints progress, Ctrl+C cancels and removes the partial copy, waits for the hash and prints it.
- **Part 2 (prototype approved by the user on 2026-11-30, with: list the allowed folders in the outside-roots error, move to "Verificado" by itself when the hash ends, entry only in the upload step)**:
  - **Migration `028-video-jobs-import-kind.js`**: SQLite cannot change a CHECK, so the table is rebuilt (create `video_jobs_new` with `kind IN ('render','transcribe','cuts','import')`, copy rows, drop, rename, recreate both indexes). Owner stays `web`.
  - **Job kind `import`** in `video-jobs-run.service.js`: spec `{ dir, kind: "import", request: { path, name } }`; runs `checkImport` again (the file may have changed since the request) and `transferImport` with the job signal and progress (`step: "copy"` or `"link"`); result `{ output: "bruto/<name>", method, sizeBytes }`. The hash continues after the job ends and only updates `origem.json`.
  - **Route `POST /api/project/:slug/video/:id/import`** `{ path, name? }` (same-origin guard, project check): runs `checkImport` first so errors come back at once, then enqueues. Status codes: `import_disabled` 409, `outside_roots` 403 (body also has `roots`: the configured folders, approved), `not_a_file` 404, `not_a_video` 400, `invalid_name` 400, `file_exists` 409, `video_busy` 409, probe codes 400. The answer never echoes server paths other than the roots.
  - **Video state (additive)**: `origin` = `{ name, method, sizeBytes, sha256, hashedAt }` from `trabalho/origem.json`, without `originalPath`; null when there is none.
  - **Panel**: a card "Importar do disco" in the upload step as in the prototype. It adopts the returned job (kind `import`) like the others; when the job ends it refreshes the state and, while `state.origin.sha256` is null, polls the state every 3 s to switch to "Verificado".

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-08-import`, branch `feat/ep28-08-importacao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.08-importacao-por-caminho-local.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic (part 1), CP-10 manual (prototype gate) |
| Prototype (prototype) | done | | `03-prototype.html` | approved by the user on 2026-11-30 (8 demo states) |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `ui/server/services/video-import-*.service.js`, `ui/server/controllers/video-import.controller.js`, `ui/server/db/migrations/028-video-jobs-import-kind.js`, `tools/video-import.js`, `ui/web/src/islands/video/Import*.tsx` | part 1: a missing file outside the roots answers `outside_roots`; link falls back to copy also on EMLINK, EACCES and EOPNOTSUPP; `originalPath` is the real path. Part 2: 028 renames the old table instead of creating `video_jobs_new` (owners test); the job view keeps its fields, so the import answer carries `sizeBytes` beside the job for the GB progress; the result card shows in the transcribe step, where the state sends the video after the import |
| Tests (tests) | done | | `tests/video-import.test.js`, `tests/video-import-security.test.js`, `tests/video-import-panel.test.js`, `tests/video-panel-model.test.js` | CP-01 to CP-09 and CP-11 to CP-13 automatic; CP-05 ran with a directory junction on Windows; the `video_busy` part of CP-12 only proves the 409 when the first job is still running. CP-10 satisfied (prototype approved before screen code); CP-14 manual pending with the user |
| Review (review) | done | | | reviewed against the modeling; the path check uses the real path for the link or copy |
| Commit and PR (commit-pr) | done | | | part 1 commit f25e048, part 2 commit 4a8d736, both merged to main on 2026-11-30; CP-14 (import through the screen) stays pending with the user |
