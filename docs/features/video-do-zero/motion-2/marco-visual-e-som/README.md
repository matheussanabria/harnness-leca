# Milestone: F3a visuals + F4a sound

`marco.mp4` joins the video-scenes@2 visuals of the 20 s benchmark (EP-30.17, F3a) with sound (EP-30.09, F4a): the default
local SAPI voice ("Microsoft Maria Desktop", pt-BR) reading the benchmark narration, plus the synthesised scene effects
(pop, click, whoosh, typing, stamp), mixed to -16 LUFS. No music (F4b/EP-30.18) and no external voice service.
The audio goes through the product path: `audio-mix@1` plan, offline mix in Node, AAC encoded in the export page.

## Reproduce

```
node tools/video-spike/marco-render.js     # voice, scenes, cues, export: marco.mp4 + render.json (about 6 min)
node tools/video-spike/marco-measure.js    # ffprobe/ffmpeg measurement: metrics.json + one PNG per scene
```

Needs Windows (SAPI), Chrome for the export and ffmpeg/ffprobe on the PATH. SAPI is deterministic, so a rerun gives the same audio.

## Re-timing (the narration does not fit 20 s)

Spoken to the end, the five narrations need 4.86, 5.98, 6.96, 4.50 and 3.09 s (speech start to last word, measured on the WAV).
The speech is not sped up: each scene lasts its speech plus 300 ms, never less than the benchmark scene.

| Scene | Benchmark | Now | Voice ends at | Margin to the cut |
|---|---|---|---|---|
| abertura | 3.5 s | 5.2 s | 4.86 s | 340 ms |
| pedido | 3.0 s | 6.3 s | 11.18 s (scene end 11.5) | 320 ms |
| roteiro | 5.5 s | 7.3 s | 18.46 s (18.8) | 340 ms |
| aprovacao | 4.5 s | 4.8 s | 23.30 s (23.6) | 300 ms |
| chamada | 3.5 s | 3.5 s | 26.69 s (27.1) | 410 ms |

The video is 27.1 s, not 20 s. Voice clips start at their scene start, so none is cut and none overlaps the next.

## Measured (see `metrics.json`)

- MP4: 9,432,051 bytes, H.264 1080x1920 30 fps, 813 frames, 27.10 s; AAC mono 48 kHz, 27.11 s (container 27.11 s).
- Integrated loudness -16.2 LUFS, true peak -2.0 dBFS, loudness range 2.3 LU (ffmpeg ebur128 on the final file). The mix itself planned -16.09 LUFS and -2.55 dBTP before AAC.
- Silence of at least 0.35 s below -45 dB: only the last 0.39 s (26.72 to 27.11 s). No gap inside the video. No frozen video (freezedetect).
- One frame per scene (80 % of each scene) was looked at: no missing block, no clipped text, final states right (5 cards filled, stamp APROVADO on the toggle).
- The audio was measured, not listened to.

## Known limits

- The voice says "Rárnes" for "Harness" (the pronunciation rewrite of the narration normaliser); sentence-level pauses are the plain SAPI ones.
- Text on screen was written for 20 s: the approval card still says "roteiro · 5 cenas · 20 s" in a 27 s video.
- In `03-roteiro.png` the strike-through of "na mão: 4 h" crosses the lower half of the label, so it reads as clipped; the same in the F3a render (a design point of the block, not of this change).
- No word timings: the local transcriber is not installed here, so `word:<i>` anchors are not placed and cues use block anchors or ms.
- The cue anchors need the compiler's `entries`; the export controller (`audioSourceOf`) does not pass them yet, so through the UI only cues in ms are placed.
- Effect times are placed by the block anchors and the first key of the card tracks, not by ear.

## Status after F3b (code changes, this MP4 is not re-rendered)

- The approval card header is now derived from the final scene durations (`retitleApproval`, used by `marco-render.js`): a re-render says "roteiro · 5 cenas · 27 s". The committed `marco.mp4` still shows the old "20 s".
- The strike of "na mão: 4 h" is centred on the x-height of the text and nearly flat (see `../f3b/03-roteiro.png`); `marco.mp4` still has the old one.
- `audioSourceOf` now passes the compiler entries, so a UI export places the `focal-in` and `secondary-in:<n>` cues too.
- "The local transcriber is not installed here" was wrong. The product finds it (`resolveWhisper` in `tools/lib/video/binaries.js`: `HARNESS_WHISPER_CMD`, else `%LOCALAPPDATA%harness-toolswhisper-venvScriptspython.exe` plus an `import faster_whisper` probe) and on this machine it resolves to faster-whisper 1.2.1, with the tiny, base and small models cached. `marco-render.js` never called it: it records each timing with `words: []` and `aligner: "none"`, so no word times existed. Wiring it in (`createLocalTranscriber`) is an open item.
