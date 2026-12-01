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

## Measurement (CP-07), first run on 2026-11-30
Reference machine, real live of 1 h 59 min 26 s (854x480 H.264 30 fps, AAC stereo, 532 MB), imported from Downloads through the panel (EP-28.08), model `base` with faster-whisper 1.2.1 and voice filter. Times come from the `video_jobs` rows and the file dates.

| Step | Result |
|---|---|
| Import (same disk) | hard link in 0.2 s; sha256 of 532 MB in 4.7 s, in the background |
| Probe | under 1 s; `trabalho/sonda.json` 518 bytes |
| Audio extraction | under 31 s; `audio-16k.wav` 229 MB (the 32 bytes per ms estimate was right) |
| Transcription (whole job, extraction included) | 597 s for 7166 s of audio, about 12x faster than real time |
| Output | 6811 words, 859 sentences, 789 pauses; `transcricao.json` 571 KB, `indice.json` 194 KB, `transcricao.srt` 81 KB |
| Memory peak | not measured (needs the Task Manager during the run) |

Projection for a 7 h live, if the speed holds: about 35 min of transcription, a WAV of about 0.8 GB and a `transcricao.json` of about 2 MB. Both job timeouts (6 h transcription, 30 min extraction) are far from these numbers, so they stay. The 64 GB size ceiling stays provisional until a 7 h file is measured.

Pending: the 7 h run and the memory peak.

Note (2026-11-30, amended at the user's request): the default of `HARNESS_VIDEO_MAX_SOURCE_S` is now 43200 (12 h), equal to the ceiling, because a real 9 h live was refused by the 8 h default. The 8 h figures above are the original decision, kept as history. Code: `tools/lib/video/source-limits.js`; tests CP-01 to CP-04 of `tests/video-long-source.test.js` adapted.

## Measurement (CP-07), real 9 h live on 2026-11-30
Real live of 9 h 08 min (640x360 H.264 30 fps, 2.5 GB), imported from Downloads by hard link, model `base`, voice filter on, reference machine (Ryzen 5 7430U, 15 GB, no GPU), while other sessions were also running tests.

| Step | Result |
|---|---|
| Import (same disk) | hard link plus sha256 of 2.5 GB in 20.8 s |
| Audio extraction | about 1 min; `audio-16k.wav` 1.05 GB |
| Run 1 | stopped on purpose after 45 min at 29 % (time budget), about 3.5x real time |
| Run 2 (resume) | resumed from the kept windows at 28 %, failed at 32 % with `engine_failed: mkl_malloc: failed to allocate memory` while memory was taken by other work; the CLI exited with code 1 (an earlier note saying 0 was wrong: the 0 came from the wrapper command that ran after it) |
| Run 3 (resume) | from 32 % to 100 % in 10,850 s (3 h 01 min) for about 6 h 12 min of audio, about 2x real time |
| Output | 44,475 words, 7,581 sentences; `transcricao.json` 3.8 MB, `indice.json` 1.6 MB, `transcricao.srt` 551 KB |
| Memory peak (run 1) | python worker 870 MB private, ffmpeg 669 MB private |

Findings: (1) speed depends heavily on speech density: this live has about 81 words per minute against 57 in the 2 h one, so the voice filter skips less and the run is 2 to 3.5x real time instead of 12x; a 9 h live takes 3 to 4.5 hours on this machine. (2) Resume from the partial file works on a real live, twice. (3) The CLI does exit 1 when the engine fails; two real exit-0 gaps were fixed in other paths (render check failure, uncoded transcribe errors). (4) This supports EP-28.11 (mark clips while the rest is transcribed). The 64 GB size ceiling stays provisional.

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
