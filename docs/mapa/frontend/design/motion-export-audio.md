---
domain: frontend
module: design
feature: motion-export-audio
summary: EP-30.20: narration status, audio and music controls of the export dialog.
paths: [ui/public/js/modules/prototype-motion-export-audio.js]
keywords: [export, audio, narration, music, licence, dialog, ep-30-20]
updated: 2026-12-03
---
# Export dialog: sound controls

The dialog itself is in `docs/mapa/frontend/design/atelier.md`; the server side in `docs/mapa/backend/video/video-narration-app.md`.

| File | Responsibility |
|---|---|
| `ui/public/js/modules/prototype-motion-export-audio.js` | Only for the `video` screen: narration state and generation, "with audio", optional music with a required licence, SAPI fallback notice. |
