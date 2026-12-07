---
domain: frontend
module: web
feature: video-clip-editor
summary: Editor inside an open clip card of /video: video, strips with draggable handles, transcript (EP-37.02, 37.04).
paths: [ui/web/src/features/video/layout.ts, ui/web/src/islands/video/LayoutPanel.tsx, ui/web/src/islands/video/FacecamPreview.tsx, ui/web/src/islands/video/ReelsPreview.tsx, ui/web/src/islands/video/reels-preview.css, ui/web/src/features/video/compose-preview.ts, tests/video-compose-preview.test.js, tests/video-visible-width-ui.test.js, tests/video-unified-strips.test.js, ui/web/src/islands/video/InstagramSim.tsx, ui/web/src/islands/video/instagram-sim.css, ui/web/src/islands/video/draw-vertical.ts, docs/features/video-fundo-desfocado/**, docs/features/video-faixas-unificadas/**, ui/web/src/islands/video/FacecamBox.tsx, tests/video-layout-ui.test.js, docs/features/video-layout-vertical/**, ui/web/src/features/video/crop-keys.ts, ui/web/src/islands/video/CropKeysPanel.tsx, tests/video-crop-keys-ui.test.js, docs/features/video-enquadramento-tempo/**, ui/web/src/features/video/clip-editor.ts, ui/web/src/islands/video/ClipEditor.tsx, ui/web/src/islands/video/EditorZoomStrip.tsx, ui/web/src/islands/video/EditorText.tsx, ui/web/src/islands/video/useEditorPlayer.ts, ui/web/src/features/video/destinations.ts, ui/web/src/islands/video/DestinationPanel.tsx, ui/web/src/islands/video/CropFrame.tsx, tests/video-destinations-ui.test.js, ui/web/src/islands/video/clip-editor.css, tests/video-clip-editor-model.test.js, docs/features/video-editor-card/**, docs/harness-evolution/02-epics/EP-37-editor-de-recorte-no-card/**]
keywords: [editor, card, recorte, faixa, alca, handle, zoom, transcricao, video, EP-37]
updated: 2026-12-02
---
# Video clip editor

| File | Responsibility |
|---|---|
| `ui/web/src/features/video/clip-editor.ts` | Pure rules: one open card, zoom window and its walk, an edge from a pointer or a key, words of the clip. |
| `ui/web/src/islands/video/ClipEditor.tsx` | The editor of an open card: own video, controls, overview strip, window buttons, zoom strip and transcript. |
| `ui/web/src/islands/video/EditorZoomStrip.tsx` | EP-37.08: the clip strip: white line of the video time (drag, or press the background), orange line per frame key (drag), green edge handles, wheel walks the window, arrow keys on lines and handles. |
| `ui/web/src/islands/video/EditorText.tsx` | Transcript of the clip with the clip words highlighted; a click goes to the word; can be minimised (EP-37.08). |
| `ui/web/src/islands/video/useEditorPlayer.ts` | Own `<video>` of the open card; plays the clip and stops at its end; speed. |
| `ui/web/src/features/video/destinations.ts` | EP-37.03: pure rules: list of destinations (up to 4, the last stays), crop on the vertical ones, length warnings. |
| `ui/web/src/islands/video/DestinationPanel.tsx` | EP-37.03: tabs Vertical and Horizontal, destination chips, count of files and length warnings. |
| `ui/web/src/features/video/crop-keys.ts` | EP-37.05: pure rules of the frame position keys (add, move, remove, curve, fit before saving); same curve as the render. |
| `ui/web/src/islands/video/CropKeysPanel.tsx` | EP-37.05: "Enquadramento no tempo" block of the editor: points at the player time, Esquerda/Centro/Direita, slider and typed % per point, Facecam, remove. |
| `tests/video-crop-keys-ui.test.js` | EP-37.05: editor rules and agreement with the server curve. |
| `ui/web/src/features/video/layout.ts` | EP-37.06: pure rules of the vertical layout (frame or fit) and the small facecam window; same limits as the server. |
| `ui/web/src/islands/video/LayoutPanel.tsx` | EP-37.06: "Layout do vertical" block: Quadro or Jogo inteiro, facecam on, corner, size, shape, border. |
| `ui/web/src/islands/video/FacecamBox.tsx` | EP-37.06: the facecam rectangle over the video (drag, handle, arrow keys). |
| `tests/video-layout-ui.test.js` | EP-37.06: editor rules, and what they write the server accepts. |
| `ui/web/src/islands/video/CropFrame.tsx` | EP-37.03: the 9:16 frame over the video, draggable (or arrow keys); the whole picture for a horizontal one; `solid` hides the outside ("Ver só o enquadramento"). |
| `tests/video-destinations-ui.test.js` | EP-37.03 CP-01 to CP-05 (pure rules). |
| `ui/web/src/islands/video/clip-editor.css` | Styles of the editor in the card. |
| `tests/video-clip-editor-model.test.js` | Tests of the pure rules (CP-02, CP-03 of 37.02; CP-01 to CP-04 of 37.04). |
| `docs/features/video-editor-card/` | Dossier: status, BDD and the approved prototype of EP-37. |
| `tests/video-visible-width-ui.test.js` | EP-37.07 CP-07: rules of the visible width in `layout.ts` (`setView`, `viewOf`); the control is in `LayoutPanel.tsx`, the frame width in `CropFrame.tsx`. |
| `ui/web/src/islands/video/FacecamPreview.tsx` | EP-37.06: the facecam window drawn live (canvas from the editor video) inside the vertical frame, with the corner, size, shape and border of the contract. Used by `CropFrame.tsx`. |
| `ui/web/src/islands/video/ReelsPreview.tsx`, `reels-preview.css` | EP-37.07: live preview of the vertical (game at the chosen width with bars, facecam window with shape and border), with the Reels interface of the Atelier prototype as an option. |
| `ui/web/src/features/video/compose-preview.ts` | Geometry of that preview, same rules as the render. |
| `tests/video-compose-preview.test.js` | Geometry of the preview against the render rules. |
| `tests/video-unified-strips.test.js` | EP-37.08 CP-01 to CP-03: move a key in time, walk the overview window, time under the pointer. |
| `ui/web/src/islands/video/draw-vertical.ts` | EP-37.09: draws one frame of the vertical (game, blurred backdrop, facecam) on a canvas; used by the preview and the simulation. |
| `ui/web/src/islands/video/InstagramSim.tsx`, `instagram-sim.css` | EP-37.09: the clip as a reel on Instagram, over the whole screen, after the Atelier prototype. |
