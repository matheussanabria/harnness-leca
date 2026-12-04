---
domain: frontend
module: design
feature: video-scenes-panel
summary: EP-30.22: Cenas panel of the Atelier with the scene list and the edit form, under the motion bar.
paths: [ui/public/js/modules/video-scenes-panel.js, ui/public/js/modules/video-scenes-view.js, ui/public/js/modules/video-scenes-api.js, ui/public/js/modules/video-scenes-adjust-view.js, ui/public/js/modules/video-scenes-components.js, ui/public/js/modules/video-scenes-components-view.js, ui/public/css/design/43-video-scenes.css]
keywords: [scenes, edit, panel, atelier, video, cenas, ep-30-22]
updated: 2026-12-04
---
# Cenas panel

Server side: `docs/mapa/backend/video/video-scene-edit.md`. The button sits in the motion bar (`prototype-motion-player.js`) and shows only on the `video` screen.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/video-scenes-panel.js` | Opens the panel, loads the scenes, sends only the changed fields, reloads the preview, narrates what changed. |
| `ui/public/js/modules/video-scenes-view.js` | HTML of the list, the form and the narration line (pure). |
| `ui/public/js/modules/video-scenes-adjust-view.js` | EP-30.23: list of the elements of the scene and the align, shift, size and font controls (pure). |
| `ui/public/js/modules/video-scenes-components.js` | EP-30.24: component actions (choose, apply, move, remove, save, rename, delete). |
| `ui/public/js/modules/video-scenes-components-view.js` | EP-30.24: library list, slot picker and block tools (pure). |
| `ui/public/js/modules/video-scenes-api.js` | GET, PATCH and narration calls; errors name the scene. |
| `ui/public/css/design/43-video-scenes.css` | Panel styles (same slate tokens as the keyframe panel). |
