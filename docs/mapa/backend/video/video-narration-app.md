---
domain: backend
module: video
feature: video-narration-app
summary: EP-30.20: narration from the app (service, routes, video_narrate tool) and the music folder listing.
paths: [ui/server/services/video-narration.service.js, ui/server/services/video-narration-*.service.js, ui/server/services/video-music-list.service.js, ui/server/services/video-bounded-call.service.js, tests/video-narration-guards.test.js, ui/server/controllers/video-narration.controller.js, tests/video-narration.test.js, tests/video-narration-ui-browser.test.js, tests/helpers/narration-fixture.js]
keywords: [narration, narrate, video_narrate, music, list, status, sapi, piper, export, ep-30-20]
updated: 2026-12-03
---
# Narration and music in the app

Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.20-narracao-e-musica-no-app.md`. The screen side is `docs/mapa/frontend/design/motion-export-audio.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-narration.service.js` | Runs `syncAndSave` with the local voice and transcriber for an approved script, one per project; restores timing@1 on failure; public status. |
| `ui/server/services/video-bounded-call.service.js` | Timeout and abort around a local engine call. |
| `tests/video-narration-guards.test.js` | Review fixes: export refusals, orphan voice, timeout and abort, errors without paths. |
| `ui/server/services/video-narration-state.service.js` | Narration state from files: none, stale (text changed or scene shorter than the speech) or ready. |
| `ui/server/services/video-narration-messages.service.js` | Fixed Portuguese texts for errors and for the SAPI fallback reason, so no path reaches the person. |
| `ui/server/services/video-narration-tool.service.js` | Agent tool `video_narrate`: starts and waits for the narration. |
| `ui/server/services/video-music-list.service.js` | Relative names of the WAV files of the music folder that the export gate accepts. |
| `ui/server/controllers/video-narration.controller.js` | GET/POST `.../prototypes/:protoId/narration` and GET `.../design/motion/music`. |
| `tests/video-narration.test.js` | CP-41 to CP-45, tool catalog, @1 voice, SAPI reason, routes (fake engines). |
| `tests/video-narration-ui-browser.test.js` | CP-47 and CP-48 in Chrome over a stubbed API (skips without a browser). |
| `tests/helpers/narration-fixture.js` | Fake voice and transcriber with injectable failures. |
