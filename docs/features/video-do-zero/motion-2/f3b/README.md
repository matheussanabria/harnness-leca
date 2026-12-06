# F3b render of the 20 s benchmark (EP-30.17)

The same 5 scenes as F3a ([../f3a/](../f3a/README.md)), now written the way the agent writes them: `video_scenes_propose`, the person's approval reply, `video_scenes_write` with a `video-scenes@2` document, then the Atelier render and the production export. New in F3b: the export runs the DOM lint (rules L8 to L13) in the same browser, before it encodes. PNGs and metrics only; the MP4 of this run (7.67 MB, 600 frames, 1080x1920, 30 fps) was kept out of the repository.

| File | What it is |
|---|---|
| `01-gancho.png` to `05-chamada.png` | One frame per scene, same instants as the prototype and F3a |
| `metrics.json` | Tracks, recipes, compile warnings, DOM lint report, export and freezedetect numbers |

## Reproduce

`node tools/video-spike/f3b-lint.js <outDir>` for the PNGs, the lint and the metrics (about 15 s), or add `--mp4 <file>` to export through `runExport` with the lint (about 4 minutes).

## Measured

| Measure | Value |
|---|---|
| Tracks / keys / stored bytes | 73 / 204 / 37,039 (limits 200 / 65,536) |
| Distinct recipes (holds not counted) | 23 names used; 5 primaries: pop-overshoot, pop-overshoot, count-up, fade-up, pop-overshoot (no primary 3 times in a row) |
| `freezedetect` (n=-60dB, d=0.3 s) | 0 spans, 0 % frozen. A loose test: it proves nothing is frozen, not that 85 % of the time has visible motion |
| DOM lint | 0 errors, 4 warnings, 3.6 s for 20 s of video (a sample each 100 ms) |
| Export | 258 s; the lint ran before the first frame |

## DOM lint on the benchmark (the 4 warnings)

| Rule | Where | Finding |
|---|---|---|
| L8 `contrast_display_low` | `roteiro`, "2 min" | 224 px dark text on the terracotta scene with the shade blob: 2.19:1 (2.98:1 on the plain terracotta). It is the approved prototype's colour choice. Reported as a warning because it is large display type; a person decides in CP-04. |
| L12 `too_many_moving` | `abertura` 600 ms (4 blocks), `roteiro` 3100 ms (6 blocks: counter, bar, labels, cards), `chamada` 2200 ms (4 blocks) | Choreographed beats that start together. The guide is 3 blocks at once. |

Compile warnings (5, unchanged from F3a except the density rule now counts only blocks with text): three scenes too short for the words on screen, `roteiro` (6 blocks with text) and `aprovacao` (5) above 4.

## Looked at

All five PNGs were opened. Layout, colours, fonts and art are as in F3a. The strike of "na mão: 4 h" in `03-roteiro.png` now crosses the middle of the x-height (checked on a 3x crop against the prototype); the header of the approval card in `04-aprovacao.png` still says "20 s" because this benchmark is 20 s long (the 27 s milestone derives it).
