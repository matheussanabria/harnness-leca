---
feature: video-fonte-varias-horas
story: EP-28.07
route: completa
updated: 2026-11-30
---
# video-fonte-varias-horas: Fonte de varias horas (lives de ate 8 h)

Started on 2026-11-30. ADR-021 decision 5 amendment approved by the user on 2026-11-30 (CP-08 satisfied).

## Modeling
- **One place for the source limits**: new `tools/lib/video/source-limits.js`, next to `limits.js` (output limit, unchanged). `sourceLimits(env)` returns `{ maxDurationMs, maxBytes, warnings }`.
  - `HARNESS_VIDEO_MAX_SOURCE_S`: default 28800 (8 h), absolute ceiling 43200 (12 h). A value that is not a positive number, or is above the ceiling, is refused: the default is used and a warning names the variable and the ceiling (logged once per process).
  - `HARNESS_VIDEO_MAX_SOURCE_MB` (RF2): default 8192 (the current 8 GiB), provisional ceiling 65536 (64 GiB). The ceiling is confirmed or changed after the real measurement (CP-07).
- **Probe** (`video-probe.service.js`): `checkLimits` takes its defaults from `sourceLimits()` instead of the 6 h output ceiling of `video-schema.service.js`. The schema keeps `ABSOLUTE_MAX_DURATION_MS` for the output only (RF3). The `too_long` and `too_large` messages cite the limit in hours or MB and the variable to change.
- **Transcription probes first**: today `transcribeVideo` extracts the audio without probing, so no source limit applies to it. It now probes the source (same limits), which also gives the duration for the disk check.
- **Free space before extracting the audio** (RF4): new `ui/server/services/video-disk-space.service.js` with `fs.statfsSync` (Node 18.15+, `bavail * bsize`). Needed bytes = WAV estimate (16 kHz mono 16-bit: 32 bytes per ms + 44) plus a 10 % margin. When short, error code `disk_full` with needed and free sizes in MB. The check is injectable for tests.
- **Out of scope, recorded**: the browser upload limit (`HARNESS_VIDEO_MAX_UPLOAD_MB`, 2 GB) stays as it is; a 7 h file enters through the local import of EP-28.08. The transcription job timeout (6 h) and the audio extraction timeout (30 min) stay; the measurement (CP-07) says whether they need to change.
- **Measurement (CP-07)**: manual, with a real long live on the reference machine. The user has a 2 h live at 480p (about 1 GB); a 7 h file is not available yet. The 2 h numbers are recorded first and the 7 h run stays pending.

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | worktree `.claude/worktrees/ep28-07-fonte`, branch `feat/ep28-07-fonte-longa` |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-28-recortes-de-videos-longos/28.07-fonte-de-varias-horas.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-06 automatic, CP-07 manual, CP-08 satisfied by the ADR amendment |
| Prototype (prototype) | skipped | Sem elemento visual novo | | errors use the existing error line of the panel |
| Modeling (modeling) | done | | `_status.md` | section Modeling above |
| Development (dev) | done | | `tools/lib/video/source-limits.js`, `ui/server/services/video-disk-space.service.js`, `video-probe.service.js`, `video-transcribe.service.js` | a bad value warns on the first probe, not at boot; transcription now writes `trabalho/sonda.json` because it probes first |
| Tests (tests) | done | | `tests/video-long-source.test.js` | CP-01 to CP-06 automatic; CP-07 (real measurement) pending with the user |
| Review (review) | done | | | reviewed against the modeling |
| Commit and PR (commit-pr) | done | | | commit bf73837, merged to main on 2026-11-30; CP-07 (real measurement) stays pending with the user |
