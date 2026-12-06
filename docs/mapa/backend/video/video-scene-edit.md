---
domain: backend
module: video
feature: video-scene-edit
summary: "EP-30.22 to 30.24: edit a scene, adjust a block and use project components without the chat."
paths: [ui/server/services/video-scene-edit.service.js, ui/server/controllers/video-scene-edit.controller.js, tests/video-scene-edit.test.js, ui/server/services/video-blocks/adjust.js, tests/video-adjust.test.js, ui/server/services/video-components.service.js, ui/server/services/video-scene-blocks.service.js, ui/server/controllers/video-components.controller.js, tests/video-components.test.js]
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

| `ui/server/services/video-blocks/adjust.js` | EP-30.23: `block.adjust` (align, dy, scale, font): limits, rectangle after the template, scale wrapper, font by block type. |
| `tests/video-adjust.test.js` | EP-30.23 CP-01 to CP-05. |

| `ui/server/services/video-components.service.js` | EP-30.24: native and saved components of the project (design/video-components.json), save, rename, delete, copy into a scene. |
| `ui/server/services/video-scene-blocks.service.js` | Block changes of a scene: adjust, add a component, remove, move to another slot. |
| `ui/server/controllers/video-components.controller.js` | GET/POST `.../design/video/components`, POST `.../components/:id` (rename, delete). |
| `tests/video-components.test.js` | EP-30.24 CP-01 to CP-07. |

`saveEditedScript` and `restoreScript` live in `ui/server/services/video-script.service.js`: the person's edit is written as approved by them.
