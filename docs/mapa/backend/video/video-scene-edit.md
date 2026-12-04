---
domain: backend
module: video
feature: video-scene-edit
summary: EP-30.22: edit one scene (texts, duration, background, transition, order) without the chat; the edit approves the script.
paths: [ui/server/services/video-scene-edit.service.js, ui/server/controllers/video-scene-edit.controller.js, tests/video-scene-edit.test.js]
keywords: [edit, scene, atelier, patch, reorder, approval, rev, ep-30-22]
updated: 2026-12-04
---
# Scene editor, server side

Story: `docs/harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.22-editar-cena-sem-o-chat.md`. The screen side is `docs/mapa/frontend/design/video-scenes-panel.md`.

| File | Responsibility |
|---|---|
| `ui/server/services/video-scene-edit.service.js` | `readEditable` (scenes, texts, timing and the choices) and `editScene` (rev check, new script lines, scenes recompiled in one version; a refused edit restores the script). |
| `ui/server/controllers/video-scene-edit.controller.js` | GET `.../prototypes/:protoId/video/scenes` and PATCH `.../video/scenes/:sceneId` with `{ rev, changes }`. |
| `tests/video-scene-edit.test.js` | CP-01 to CP-06. |

`saveEditedScript` and `restoreScript` live in `ui/server/services/video-script.service.js`: the person's edit is written as approved by them.
