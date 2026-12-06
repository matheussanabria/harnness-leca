---
feature: video-destinos-multiplos
story: EP-37.03 (server side)
route: completa
updated: 2026-12-02
---
# video-destinos-multiplos: several destinations per clip, each with its own framing

Server and contract side of EP-37.03, on the person's decision (2026-12-02) of one clip item with a list of destinations. Story: `../../harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/37.03-enquadramento-e-destinos.md`. The tabs, the frame overlay and the destination chips are the UI part, still pending.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-02, CP-03 and CP-05 automatic; CP-01 and CP-04 belong to the UI |
| Prototype (prototype) | done | | `../video-editor-card/03-prototype.html` | Approved on 2026-12-02 |
| Modeling (modeling) | skipped | Small optional field over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-clips.service.js`, `video-batch.service.js`, `video-compose-plan.service.js` | |
| Tests (tests) | done | | `tests/video-destinos-multiplos.test.js` | 5 new pass; full suite 3871 tests, 3 fail under load (menu CP-06, project-meta CP-09, motion-export API) in files this story does not touch; project-meta passes alone (9/9), the machine was busy with parallel work |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | done | | branch `feat/ep-37-03-destinos-servidor` | Not merged: awaiting the person approval |

## Decisions
- `target` stays the main destination and `destinations` is optional, so a clips file written before this story loads and renders exactly as it did. `destinations`, when present, starts with `target`.
- Validation: 1 to 4 destinations, known targets, no repeats, `cropX` a number from 0 to 1 and only on a vertical destination, unknown keys refused. The optimistic `rev` save is untouched.
- The batch expands each accepted clip into one unit per destination (`unitsOf`). The first keeps the clip id, so folder and file names do not change; the others use `<id>-<target>` and carry `parentId`, so their folder is `<id>-<target>-<title slug>`.
- `cropX` reaches the render through `video-edit@1` (new optional key `cropX`, 0 to 1) and the ffmpeg crop expression `(iw-ow)*cropX`. Without it the filter is the same as before (centred).
- Horizontal destinations have no captions yet (EP-28.06), so a YouTube output of a clip is rendered without them.

## UI (2026-12-02, branch feat/ep-37-03-ui)
Tabs, destination chips, the 9:16 frame over the video (drag or arrow keys) and the length warnings are in the open card (`DestinationPanel.tsx`, `CropFrame.tsx`, rules in `destinations.ts`, tests in `tests/video-destinations-ui.test.js`). The closed card keeps its select for the main destination and notes the extra ones.

## Pending
- The panel UI of 37.03 (tabs, moldura, chips, duration warning per destination) and its reading of `parentId` items of the batch.
- The batch card of the panel shows one row per unit; the extra rows are not yet grouped under their clip.
