# F3a render of the 20 s benchmark (EP-30.17)

The approved hand-made prototype ([../prototipo/](../prototipo/README.md)) rebuilt by the engine: the same 5 scenes written as `video-scenes@2` (`tests/helpers/benchmark-v2.js`), compiled by templates, recipes and the motion grammar, rendered through the real chain (script proposed and approved, scenes saved by the store, Atelier render, production export). 1080x1920, 30 fps, 20 s, no sound.

| File | What it is |
|---|---|
| `benchmark.scenes.json` | The `video-scenes@2` source (no free text: screen texts come from the approved script) |
| `benchmark.motion.json` | Compiled motion@1 timeline |
| `benchmark-f3a.mp4` | Export, 7.67 MB. Committed, like `prototipo/prototipo.mp4` (9.25 MB) |
| `01-gancho.png` to `05-chamada.png` | One frame per scene, same instants as the prototype |
| `metrics.json` | Measured numbers |

## Reproduce

`node tools/video-spike/f3a-render.js` (PNGs, MP4 and metrics, about 4 minutes; the last export took 256 s) or `--png` for the frames only.

## Metrics (`metrics.json`)

| Measure | Value |
|---|---|
| Tracks | 73 (prototype 70; limit 200) |
| Keys | 204 (prototype 195) |
| Stored bytes | 37,039 (prototype 35,317; limit 65,536) |
| MP4 | 600 frames, 1080x1920, 7,667,869 bytes |
| Frozen time, `freezedetect` (as configured in the script) | 0 spans, 0 % |

## Gaps against the prototype

Compared frame by frame (PNG against PNG). Layout, colours, fonts, art and beats are close; what is left is small and all visible in the PNGs.

1. Scene 2 (`02-pedido`): the underline under "uma frase." is shifted about 35 px right and 25 px up; the card is about 20 px higher; the ring around the send button is smaller (about 195 px against 250 px).
2. Scene 3 (`03-roteiro`): the whole stack is about 10 px higher; the strike line sits lower on "na mao: 4 h" (it cuts the lower half of the letters; the prototype crosses the middle).
3. Scene 4 (`04-aprovacao`): the stack is about 8 px higher; "um toque." is about 18 px narrower; the progress bar fill is a little shorter (199 px against 206 px).
4. Scene 5 (`05-chamada`): the reward pill is smaller (140 px high and 855 px wide against 156 and 947), so the text and arrow sit tighter; the HARNESS field shows a caret where the prototype shows none (different instant of the typing).
5. Scene 1 (`01-gancho`): "20" is slightly smaller and about 10 px higher; the dot on the ring is about 10 px off.

Estimates are read from the PNGs by eye, not measured by tool.

None of these changes the structure or the timing; the frames are different instants of the same motion, which explains part of the 5 to 10 px offsets. They are not tuned to zero in F3a.

## Lint warnings (5)

| Scene | Warning | Decision |
|---|---|---|
| `abertura` (3500 ms, 11 words), `pedido` (3000 ms, 14 words), `roteiro` (5500 ms, 19 words) | too short for the text on screen | Content is the cause, not the rule: the benchmark is fixed at 20 s and its narration was written for that total. Left as is; F3b should re-time against the narration, not the other way round. |
| `roteiro` (7 blocks), `aprovacao` (6 blocks) | more than 4 blocks (one idea per scene) | Rule is too coarse for decorative blocks (bar, scene-cards, meta line) that reinforce one idea. The schema allows 8. Left as is; the lint should count only blocks that carry text. |
