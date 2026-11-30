---
domain: backend
module: video
feature: video-probe
summary: Media probe of a recorded video with ffprobe: rotation, fps, audio, limits and sonda.json (EP-27.03).
paths: [ui/server/services/video-probe-describe.service.js, ui/server/services/video-probe.service.js, tools/video-probe.js, tests/video-probe.test.js, docs/features/video-sonda/**, tools/lib/video/source-limits.js, tests/video-long-source.test.js]
keywords: [video, probe, ffprobe, rotation, variable fps, sonda, video-probe, EP-27]
updated: 2026-11-30
---
# Video media probe

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.03 notes). ffprobe runs with an argument vector and no shell.

| File | Responsibility |
|---|---|
| `ui/server/services/video-probe-describe.service.js` | Pure: ffprobe JSON to size after rotation and pixel aspect, fps and variable-fps flag, codecs, audio and warnings. |
| `ui/server/services/video-probe.service.js` | Runs ffprobe (timeout, output cap), applies the size and duration limits with error codes, writes `trabalho/sonda.json` atomically. |
| `tools/lib/video/source-limits.js` | `sourceLimits(env)`: source duration (default 8 h, ceiling 12 h) and size (default 8192 MB, ceiling 65536 MB) with warnings logged once (EP-28.07). |
| `tools/video-probe.js` | CLI: `node tools/video-probe.js <project> <video-id> <relative path>`. |
| `tests/video-probe.test.js` | CP-01 to CP-08; CP-08 uses the real ffprobe and is skipped without ffmpeg. |
| `tests/video-long-source.test.js` | EP-28.07 CP-01 to CP-06: source limits, output limit kept, free space before extraction. |
| `docs/features/video-sonda/` | Dossier: BDD and `_status.md`. |
