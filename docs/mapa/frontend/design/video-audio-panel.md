---
domain: frontend
module: design
feature: video-audio-panel
summary: EP-30.26: Áudio panel of the Atelier with the tracks, volumes, effects, music and the mix preview.
paths: [ui/public/js/modules/video-audio-panel.js, ui/public/js/modules/video-audio-view.js, ui/public/js/modules/video-audio-api.js, ui/public/css/design/44-video-audio.css]
keywords: [audio, panel, atelier, video, faixas, volume, ep-30-26]
updated: 2026-12-04
---
# Áudio panel

Server side: `docs/mapa/backend/video/video-audio-tracks.md`. The button sits in the motion bar (`prototype-motion-player.js`), shows only on the `video` screen and opens the section under the Cenas panel.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/video-audio-panel.js` | Opens the panel, saves volumes and music on change, mutes a scene, adds, edits and removes effects, plays the mix. |
| `ui/public/js/modules/video-audio-view.js` | HTML of the lanes, the sliders and the effect form (pure). |
| `ui/public/js/modules/video-audio-api.js` | Read, save, effects (scene PATCH) and listen calls. |
| `ui/public/css/design/44-video-audio.css` | Panel styles (same slate tokens as the scene editor). |
