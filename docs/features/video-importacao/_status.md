---
feature: video-importacao
story: EP-28.08
route: completa
updated: 2026-11-30
---
# video-importacao: Importar gravacao do disco sem upload

Started on 2026-11-30. Delivered in two parts: part 1 (service and CLI, no screen) and part 2 (panel entry, after the prototype is approved, CP-10).

## Modeling
- **Roots** (`ui/server/services/video-import-roots.service.js`): `HARNESS_VIDEO_IMPORT_ROOTS` is a list separated by `;` (Windows) or the platform `path.delimiter`. Each root must be an absolute folder that exists; invalid entries are ignored with a warning. Empty or missing variable: every import is refused with `import_disabled` and an instruction to set the variable (CP-09).
- **Validation** (`ui/server/services/video-import-check.service.js`), before any read of the content: `fs.realpathSync.native` of the file and of each root, then the real file path must be inside a real root (compare with `path.relative`, case-insensitive on Windows). This refuses `..` and links that point outside (CP-04, CP-05). Then it must be a regular file with a video extension (`.mp4 .mov .mkv .webm`); then the probe (`probeFile`) confirms it is a video with the EP-28.07 source limits (CP-06). Errors: `outside_roots`, `not_a_file`, `not_a_video`, plus the probe codes.
- **Name in `bruto/`**: the original file name, checked with the same rule as the upload (`targetOf`), or `--name` to choose another. An existing name is refused with `file_exists` and the existing file is never touched (CP-07).
- **Transfer** (`ui/server/services/video-import-transfer.service.js`): `fs.linkSync` (hard link) first (CP-01). On `EXDEV` (another volume) or `EPERM`/`ENOTSUP`, streaming copy to `bruto/<name>.<pid>.tmp` with `onProgress({ copiedBytes, totalBytes, percent })` and an `AbortSignal`; at the end rename to the final name with an exclusive check; on error or cancel the temp file is removed (CP-02, CP-03).
- **Origin** (`trabalho/origem.json`, written by the transfer service): `{ schema: "video-origin@1", originalPath, sizeBytes, modifiedAt, importedAt, method: "hardlink" | "copy", name, sha256: null }`. The sha256 is computed after the file is in `bruto/` and written when it finishes (`sha256` and `hashedAt`); the source is usable before that (CP-08). `originalPath` is local data in the project folder and never goes to the panel answers.
- **CLI** (`tools/video-import.js <project> <video-id> <absolute path> [--name <file>]`): prints progress, Ctrl+C cancels and removes the partial copy, waits for the hash and prints it.
- **Part 2 (after prototype approval)**: an `import` job kind in the video queue (needs a new migration because 027 restricts `kind` with a CHECK), a route that only takes a path and validates on the server, and the panel entry.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-08-import`, branch `feat/ep28-08-importacao` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.08-importacao-por-caminho-local.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-09 automatic (part 1), CP-10 manual (prototype gate) |
| Prototype (prototype) | open | | `03-prototype.html` | panel entry with 8 demo states; waiting for approval; part 1 does not need it |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | open | | `ui/server/services/video-import-*.service.js`, `tools/video-import.js` | part 1 done (service and CLI); part 2 (queue job, route, panel) waits for the prototype. Deviations: a missing file outside the roots answers `outside_roots`; link falls back to copy also on EMLINK, EACCES and EOPNOTSUPP; `originalPath` is the real path |
| Tests (tests) | open | | `tests/video-import.test.js`, `tests/video-import-security.test.js` | part 1: CP-01 to CP-09 pass (16 tests); CP-05 ran with a directory junction on Windows |
| Review (review) | open | | | |
| Commit and PR (commit-pr) | open | | | |
