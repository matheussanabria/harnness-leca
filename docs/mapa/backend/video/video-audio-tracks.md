---
domain: backend
module: video
feature: video-audio-tracks
summary: EP-30.26: saved volumes, muted voices, effects and music of a video; the mix the export and the preview share.
paths: [ui/server/services/video-audio-settings.service.js, ui/server/services/video-audio-source.service.js, ui/server/services/video-audio-read.service.js, ui/server/services/video-audio-wav.service.js, ui/server/services/video-scene-sfx.service.js, ui/server/controllers/video-audio.controller.js, tests/video-audio-tracks.test.js]
keywords: [audio, mix, volume, music, sfx, preview, atelier, faixas, ep-30-26]
updated: 2026-12-04
---
# Audio tracks of the video

Pipeline underneath: `video-audio.md`. Routes: GET and POST `.../prototypes/:protoId/video/audio`, POST `.../video/audio/listen` (WAV of the mix, nothing written to disk). Effects are edited with the scene PATCH (`changes.sfx`, whole list).

| File | Responsibility |
|---|---|
| `ui/server/services/video-audio-settings.service.js` | Settings saved in `audio/mix-settings.json` of the prototype: gains (voice, effects, music), duck, music and licence, muted scenes; field-pathed 422 errors, nothing written when one is wrong. Lists the WAV files of the music folder. |
| `ui/server/services/video-audio-source.service.js` | What the mix is made from (scenes, voice minus muted, saved gains, saved music); shared by the export and the preview; `renderPreview` renders the WAV. |
| `ui/server/services/video-audio-read.service.js` | Tracks on the video timeline (scene start, voice, cues with their time) and the choices for the panel. |
| `ui/server/services/video-audio-wav.service.js` | Mono floats to a 16-bit WAV. |
| `ui/server/services/video-scene-sfx.service.js` | Checks the effects list of a scene: known sound, time inside the scene or an anchor that has a place to fall. |
| `ui/server/controllers/video-audio.controller.js` | Read, save and listen endpoints. |
| `tests/video-audio-tracks.test.js` | CP-01 to CP-07. |
