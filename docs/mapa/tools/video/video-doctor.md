---
domain: tools
module: video
feature: video-doctor
summary: Video doctor CLI, safe binary resolution and the per-video folder convention (EP-27.02).
paths: [tools/video-doctor.js, tools/lib/video/binaries.js, tools/lib/video/doctor.js, tools/lib/video/paths.js, tests/video-doctor.test.js, docs/features/video-doctor/**]
keywords: [video, doctor, ffmpeg, ffprobe, whisper, yt-dlp, winget, paths, EP-27]
updated: 2026-11-26
---
# Video doctor and folders

Reports what recorded-video editing needs and never installs anything. Rules: ADR-021 and `tools/lib/bin.js` (absolute PATH folders only, `.exe` only on Windows, no shell).

| File | Responsibility |
|---|---|
| `tools/video-doctor.js` | CLI: readable report or `--json`; exit code 0 only when every required item is present. |
| `tools/lib/video/binaries.js` | Resolves ffmpeg, ffprobe, yt-dlp, the browser and the transcription engine: env var, absolute PATH, then winget folders (Links and `Packages/Gyan.FFmpeg_*`). |
| `tools/lib/video/doctor.js` | Builds the checks (including the optional Piper and Kokoro voices, files only) with hints for what is missing and formats the report; only version probes run. |
| `tools/lib/video/paths.js` | `projects/<slug>/video/<id>/{bruto,referencias,imagens,trabalho,saida}`: name validation, `resolveInside` and on-demand creation. |
| `tests/video-doctor.test.js` | CP-01 to CP-09 (six model Windows machines and are skipped elsewhere). |
| `docs/features/video-doctor/` | Dossier: BDD and `_status.md`. |

Environment variables: `HARNESS_FFMPEG_PATH`, `HARNESS_FFPROBE_PATH`, `HARNESS_YTDLP_PATH`, `HARNESS_CHROME_PATH`, `HARNESS_WHISPER_CMD`.
