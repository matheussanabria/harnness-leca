# Milestone: F3a visuals + F4a sound

`marco.mp4` joins the video-scenes@2 visuals of the 20 s benchmark (EP-30.17, F3a) with sound (EP-30.09, F4a): the default
local voice (Piper `faber-medium`, pt-BR) reading the benchmark narration, plus the synthesised scene effects
(pop, click, whoosh, typing, stamp), mixed to -16 LUFS. No music (F4b/EP-30.18) and no external voice service.
The audio goes through the product path: `audio-mix@1` plan, offline mix in Node, AAC encoded in the export page.

## Reproduce

```
node tools/video-spike/marco-render.js     # voice, scenes, cues, export: marco.mp4 + render.json (about 5 min)
node tools/video-spike/marco-measure.js    # ffprobe/ffmpeg measurement: metrics.json + one PNG per scene
```

Needs the Piper voice (else the Windows SAPI voice is used and the timing changes), Chrome for the export and ffmpeg/ffprobe. A rerun with Piper was not checked to give byte-identical audio.

## Re-timing

The speech is not sped up: each scene lasts its speech plus 300 ms, never less than the benchmark scene.

| Scene | Benchmark | Now | Voice ends at (video time) | Margin to the cut |
|---|---|---|---|---|
| abertura | 3.5 s | 3.5 s | 2.89 s | 610 ms |
| pedido | 3.0 s | 4.4 s | 7.53 s | 370 ms |
| roteiro | 5.5 s | 5.5 s | 12.76 s | 640 ms |
| aprovacao | 4.5 s | 4.5 s | 16.22 s | 1680 ms |
| chamada | 3.5 s | 3.5 s | 20.14 s | 1260 ms |

The video is 21.4 s (the SAPI render of the same script was 27.1 s).

## Measured on 2026-12-03 (see `metrics.json`)

- MP4: 8,175,609 bytes, H.264 1080x1920 30 fps, 642 frames, 21.40 s; AAC mono 48 kHz.
- Integrated loudness -16.1 LUFS, true peak -2.3 dBTP, loudness range 3.5 LU. No frozen video, no export warnings.
- Five silences of at least 0.35 s below -45 dB, one at the end of each scene; the longest is 1.63 s (16.28 to 17.91 s), because `aprovacao` keeps its benchmark length.
- The audio was measured, not listened to. Frames `03-roteiro.png` and `04-aprovacao.png` were looked at; the card says "21 s".

## Known limits

- The voice says "Rárnes" for "Harness" (the pronunciation rewrite of the narration normaliser); approved by ear on a sample, not yet in this video.
- No word timings: `marco-render.js` records each timing with `words: []` and `aligner: "none"`, so `word:<i>` anchors are not placed. Wiring `createLocalTranscriber` into it is open.
- Effect times are placed by block anchors and the first key of the card tracks, not by ear.
