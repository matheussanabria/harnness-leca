# ADR-021: Recorded-video editing is declarative data, with ffmpeg as the engine

- Status: accepted by the user on 2026-11-30 (proposed in EP-27 story 27.01, 2026-11-26)
- Date: 2026-11-26
- Related: ADR-018 (motion@1, export without ffmpeg), ADR-013 (identity and audit), ADR-011 (React islands), EP-24, EP-27, EP-28 (long videos and live clipping)
- Evidence: `docs/features/edicao-video-spikes/relatorio.md` (EP-27.00, synthetic material, single runs, real Portuguese speech not yet measured)

## Context
The Harness renders animated Atelier screens to video (ADR-018) but cannot decode, cut, transcribe or compose a recorded video. The target is a vertical (9:16) reel of 15 to 90 s: cut the silences, caption word by word, add music, and show the result for approval before anything leaves the machine. The six reels studied do the same with Remotion, HyperFrames or FFmpeg.

Measured on the reference machine (Windows 11, 14.8 GB, integrated GPU, 61.5 s source at 1080x1920):
- Cutting 3 segments (30 s out): ffmpeg 9.4 s, `mediabunny` in Chrome 24 s with the whole output held in memory.
- A transparent caption layer needs `omitBackground`; rendering per frame costs 180 ms, per caption state 338 ms (about 70x less work).
- Transcription with word timing works in `faster-whisper` (`base` about 7 to 11 s for 61.5 s, 73 s for 10 min).
- Playwright `route.fulfill` fails above about 512 MB; `mediabunny` aborts on files with invalid timestamps.

## Decision
1. **Engine: ffmpeg, optional at install time, required by this module.** The path comes from `HARNESS_FFMPEG_PATH`, then PATH. The motion export keeps working without it (ADR-018 decision 5 is not reversed; this ADR extends it to recorded video). `tools/video-doctor.js` (27.02) reports what is missing and never installs anything. `mediabunny` stays as an alternative for short clips only, and is not built in EP-27.
2. **Transcription engine behind `HARNESS_WHISPER_CMD`.** The reference setup is `faster-whisper` in an isolated Python 3.12 virtual environment outside the repository, model `base` by default and `small` optional, with voice-activity filtering. `whisper.cpp` was dropped because it publishes no Windows binary. Sending audio to a third-party API needs explicit user consent and a secret in the existing vault.
3. **Two validated contracts, same spirit as `motion@1`** (allow list of keys, limits, errors `{ path, code, message }`, unknown keys rejected):
   - `video-edit@1`: `fps` (24, 30, 60), `size`, `source`, `cuts` (`auto-silence` with `minPauseMs` and `padMs`, or `manual` with ordered `keep` segments on the source timeline), `captions`, `overlays`, `music`, `style`. All other times are in milliseconds on the output timeline.
   - `captions@1`: `language`, `layout` (at most 2 lines), `highlight`, and `words` with `startMs` and `endMs`. Word text never carries markup.
   - Every file reference is a path relative to `projects/<slug>/video/<id>/`: forward slashes only, no absolute path, drive letter, empty segment or `..`, with an extension allow list per field.
4. **Captions are rendered by state, not by frame.** A dedicated render page reads `captions@1` and implements the same `window.__harnessMotion` contract (`ready`, `seek`, `duration`), so the existing capture code is reused. One transparent PNG is produced when the highlighted word changes (about 200 states per minute of speech), and ffmpeg composes them with `overlay` and `enable='between(t,a,b)'`. `motion@1` is not used for word captions: it is capped at 200 tracks and 60 s on purpose.
5. **Limits.** Output duration is limited by a configurable value (`HARNESS_VIDEO_MAX_DURATION_S`), 30 min by default and never above 6 hours (raised from 180 s, see the limit change notes). The contract never assumes a whole file in memory. Large files reach any browser page through HTTP with `Range`, never through `route.fulfill`. Videos of minutes to hours and live clipping belong to EP-28, which reuses these contracts. **Source duration (amended 2026-11-30, EP-28.07):** a source recording is limited separately from the output, by `HARNESS_VIDEO_MAX_SOURCE_S`, 8 hours by default and never above 12 hours, because real lives last about 7 hours. The output limit above is unchanged. Amended again on 2026-11-30 at the user's request: the default is 12 hours, equal to the ceiling, because a real 9 h live was refused by the 8 h default.
6. **Jobs.** Video render runs in its own queue (one job per project, cancellable, timeout per job), separate from the motion export queue, which keeps its fixed 10 minutes. Outputs are written atomically to `saida/`.
7. **Agents edit data, not code.** Later stories add tools that patch `video-edit@1` through the same parser, guard and validator path used by the motion tools. Nothing is published without explicit human approval per publication.

## Consequences
- ffmpeg becomes an external prerequisite for recorded video only. It is GPL-3.0 and is called as a separate process through `child_process.spawn` with an argument vector and no shell; nothing is embedded in the repository.
- Cuts keep word boundaries and padding because they are planned from word timing (27.05), not from audio energy alone.
- A file that makes `mediabunny` fail on timestamps looked healthy to ffprobe (27.03 check), so the probe cannot warn about it. This only matters for the optional `mediabunny` fallback; the ffmpeg path was not affected.
- The validators are pure. Duration, probe data and the limit come from the caller, so the same code serves the CLI, the API and the agent tools.

## Alternatives considered
- **`mediabunny` only, no ffmpeg:** works and needs no install, but was 2.5x slower in the spike, keeps output in memory, and fails on bad timestamps. Kept as a possible short-clip fallback.
- **HyperFrames or Remotion:** heavy dependencies that duplicate what motion already renders, and Remotion has its own license terms.
- **Word captions as `motion@1`:** exceeds the track limit for a 60 s video.
- **`whisper.cpp`:** no official Windows binary and no compiler on the reference machine.
- **No duration ceiling:** a typo in a limit could queue a multi-hour render; the 6 hour cap keeps a mistake bounded.

## Implementation notes (27.03)
- The probe runs `ffprobe -v error -print_format json -show_format -show_streams -i <file>` with an argument vector and no shell, a 60 s timeout and a 20 MB cap on the output, and writes `trabalho/sonda.json` atomically (`video-probe@1`).
- `video-probe@1` holds `sizeBytes`, `durationMs`, `width` and `height` already corrected by rotation (display matrix or the legacy `rotate` tag) and by the pixel aspect ratio, the stored size, `rotation`, `fps`, `fpsVariable` (average against nominal rate, tolerance 2%), `video` and `audio` details, `hasAudio`, `container`, `source` and `warnings`.
- Warning codes: `variable_fps`, `no_audio`, `odd_start_time`, `frame_count_mismatch`, `hdr_source`, `non_square_pixels`. Error codes: `file_not_found`, `ffprobe_missing`, `ffprobe_failed`, `probe_timeout`, `not_media`, `invalid_probe_output`, `no_video_stream`, `no_duration`, `too_large`, `too_long`.
- Default limits: 8 GiB per file and 6 hours per video, both overridable downwards or upwards for size, never above 6 hours for duration.

## Implementation notes (27.04)
- Flow: ffmpeg extracts `trabalho/audio-16k.wav` (mono, 16 kHz), an engine prints one JSON object per line (`info`, `segment` with words, `done` or `error`), the service writes `trabalho/transcricao.json` (`transcription@1`: language, model, engine, `remote`, `vad`, source, `durationMs`, words) and `trabalho/transcricao.srt`. Segments are appended to `transcricao.partial.jsonl` as they arrive; the partial file stays after a failure (resuming from it is not implemented).
- A custom `HARNESS_WHISPER_CMD` receives `--audio --model --language [--no-vad] [--allow-download]` and must follow the same line protocol. `HARNESS_WHISPER_MODEL` overrides the default model (`base`, still provisional).
- Offline by default: the worker loads only a model already on the machine; downloading it needs `--download-model`. A remote engine needs explicit consent before the audio is extracted. No remote engine exists yet.
- Long audio: faster-whisper decodes a whole file into memory (measured with `tiny`: 545 MB peak at 10 min, 2107 MB at 51 min). The worker reads the WAV in 10 min windows cut at the quietest point of the last 30 s: 588 MB peak at 51 min, 205.8 s of work, word error rate 0.0408 against 0.0395 for the whole file (synthetic repeated speech). The recogniser context restarts at each window.
- The `captions@1` cap of 50000 words does not apply to a transcription.

## Implementation notes (27.06)
- Words are cut into pages of at most two lines (default 22 characters per line). A page also ends after a pause of 600 ms or at the end of a sentence; only a single word may exceed the line length.
- Pages become contiguous visual states `{ startMs, endMs, page, active }`: the highlight stays on a word until the next one starts, a page stays 300 ms after its last word, then the layer is clear. On the frame grid the ranges are half-open `[startFrame, endFrame)`, which the composition (27.07) must respect: `between(t,a,b)` in ffmpeg includes both ends.
- Prototype approved on 2026-11-27: three presets (`yellow`, `box`, `band`) stay available and the user picks one at generation time. `captions@1` gained the optional `style` object `{ preset, font, fontSize, uppercase }`; rendering refuses captions without it. Fonts: Montserrat (default, 72 px) and Poppins from Google Fonts, or the local Segoe UI; a font that does not load is an error (`font_unavailable`), never a silent fallback.
- Render: `ui/public/video-captions/` served by a throw-away server on 127.0.0.1 and opened with the motion capture service, which gained an opt-in `transparent` screenshot. Output in `trabalho/legenda/`: PNG per visual state (none for clear states) and `estados.json` (`caption-states@1`: fps, size, style, `totalFrames`, items with `image`, `startFrame`, `endFrame`). Only 9:16 sizes; at most 3000 images. A page wider than the safe area is shrunk to fit.
- The look was first compared in the 27.06 prototype. In the prototype, 22 characters per line fit the 900 px safe width at 72 px but not at 88 px, so the render page must fit the text or shorten the lines.
- Cuts are not built yet (27.05): the layout assumes the words are already on the output timeline.

## Implementation notes (27.05)
- Auto cuts are a separate step, not part of the render job: `tools/video-cuts.js` writes `trabalho/cortes.json` (`cuts@1`: source, source duration, `minPauseMs` 400, `padMs` 80, `noiseDb` -35, `silence`, `keep`, removed and output milliseconds, warnings). The render receives the segments as a manual cut, so they can be reviewed and edited without transcribing again. `renderVideo` still refuses `auto-silence`.
- A cut needs a pause between words longer than `minPauseMs` and, when ffmpeg finds silences, only the silent part of that pause is removed. Without ffmpeg, without audio or with no silence found, the words alone decide and a warning says so.
- Cutting is never implicit (`--auto-cuts`); removing more than 25% raises `large_removal`.

## Implementation notes (27.07, queue and routes)
- Routes: `POST /api/project/:slug/video/:id/upload?name=` (raw body to `bruto/` or `imagens/`, 2048 MB by default, `HARNESS_VIDEO_MAX_UPLOAD_MB`, never overwrites), `POST .../video/:id/render` (202 with a job), `GET` and `DELETE /api/project/:slug/video-jobs/:jobId`, `GET .../video/:id/output/final*.mp4` with `Range`.
- Jobs are in memory (a server restart loses them), one running per project, 60 minute default timeout, `timeoutMinutes` from 1 to 360. Only `*.tmp` files older than 24 h are cleaned; finished videos are never removed.
- Identity and audit of ADR-013 do not exist yet, so these routes rely on the remote PIN and the same-origin rule (open item).
- Known limit: Node closes a request after 300 s, so a very slow remote upload of a large file can fail.

## Implementation notes (27.08)
- Every render (job and CLI) is followed by the check. `video-check@1` (`saida/conferencia[-n].json`) holds output, SHA-256 of the video, status (`passed`, `attention`, `failed`) and items; the `.md` is the same for a person.
- Failures: duration off by more than 100 ms, not 9:16, caption outside the safe area (90 px sides, 220 px top, 420 px bottom) or touching the edge. Attention: loudness outside -16 +/- 2 LUFS or no sound, picture frozen for 2 s or more.
- A check that cannot run keeps the video and reports `error`.

## Implementation notes (27.09)
- Tools `video_write_edit` and `video_set_cut` accept only their listed arguments, validate against the real source and rebuild captions from the saved transcription (style kept). A refused adjustment writes nothing. "Re-render only what is needed" means no new transcription or silence detection; the caption layer and composition are rendered again.
- Surface: `tools/video-edit.js` and the `video-editor` skill. The in-app tool-tag loop is Atelier specific and is not wired.
- Approval (`video-approval@1`) needs a checked, unchanged, not failed output. `tools/video-approve.js` requires an interactive terminal and a typed word. This stops an agent in a normal tool shell; it is not a security boundary against a process that fakes a terminal or writes the file. No publishing feature exists.

## Implementation notes (review of 2026-11-28)
- The output limit comes from `HARNESS_VIDEO_MAX_DURATION_S` (30 min by default). `video_set_cut` applies it to the result, not to the edit being cut.
- Choices outside `video-edit@1` (loudness normalization) are kept in `trabalho/render-options.json`. `render.json` holds the hash of the caption layer; the check measures captions only when it matches.
- Requests and edits are validated before anything is written. Non-square source pixels are squared before framing.

## Implementation notes (27.11, panel)
- The user decided on 2026-11-28 that the panel approves with a button, after the box "Assisti ao vídeo inteiro". This replaces, for the panel, the rule that approval needs an interactive terminal: `POST .../video/:id/approve` needs the same-origin rule (and the remote PIN), the `watched` flag, a checked file that did not fail and a matching hash. It does not prove that a person clicked: a script on the machine with the right headers can call it. `tools/video-approve.js` keeps the terminal rule for agents using the command line.
- Word corrections change text only (times stay) and are refused while a job of that video runs. A check result is shown only for the file it measured.

## Implementation notes (limit change)
- The default output limit rose from 180 s to 30 min (`HARNESS_VIDEO_MAX_DURATION_S`, at most 6 h) after a 12 min recording was refused by the panel. Only 10 min were measured in the spikes: longer videos are untested and may be slow. The error now names the variable.

## Implementation notes (EP-28.01 and 28.02)
- Destinations (`ui/server/services/video-targets.js`): `reels`, `tiktok`, `shorts` (1080x1920) and `youtube` (1920x1080), each with fps and a suggested duration range. The ranges are suggestions (`checkedAt: null`), not platform rules; a length outside them is a warning. `video-edit@1` already accepted any size from 16 to 3840, so the contract did not change. The destination chosen is kept in `trabalho/render-options.json`, and the check compares the ratio with the size that was asked for.
- Captions exist only for vertical video: a horizontal render with captions is refused (`captions_not_available_horizontal`) until story 28.06.
- Transcription resumes: `transcricao.partial.jsonl` has a `meta` header (source, model, language, filter, audio size), the segments and a `window` line after each finished window. A new run with the same meta keeps what is before the last `window` line and the worker skips the windows that end there (`--resume-from`). `trabalho/indice.json` (`video-index@1`) lists sentences and pauses. A custom `HARNESS_WHISPER_CMD` must accept `--resume-from` or run with resume off.
- Not measured: time and memory of a 1 h recording.

## Open points
- Real Portuguese speech (one 25.5 min meeting, 2026-11-27): `base` 398 s, `small` 708 s, 31% disagreement between them. Accuracy still needs a corrected reference, and the default model may change after it. Domain terms come out wrong in both: a glossary passed to the engine (initial prompt or hotwords) is worth testing.
- Automatic silence cut must not be the default for screen recordings: it would have removed 32% of that meeting.
- The spike numbers are single runs on synthetic material; repeat them three times before quoting them elsewhere.
