---
domain: backend
module: video
feature: video-captions
summary: Word captions layer: pages, visual states, three styles and transparent PNG render (EP-27.06).
paths: [ui/server/services/video-captions*.js, ui/public/video-captions/**, tools/video-captions.js, tests/video-captions.test.js, tests/video-captions-render.test.js, docs/features/video-legendas/**]
keywords: [video, captions, subtitles, pages, states, safe area, prototype, EP-27]
updated: 2026-11-27
---
# Video captions

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.06 notes). The user picks one of three styles when generating. Cuts (27.05) are not applied yet.

| File | Responsibility |
|---|---|
| `ui/server/services/video-captions-layout.service.js` | Pure: words to `captions@1`, pages of at most two lines (pause and sentence breaks), contiguous visual states and their frame ranges. |
| `ui/server/services/video-captions-style.js` | The three style presets, fonts, defaults and `style` validation. |
| `ui/server/services/video-captions-render.service.js` | One transparent PNG per state and `estados.json`, through a local throw-away server and the motion capture. |
| `ui/public/video-captions/` | Render page (`index.html`, `captions.css`, `captions.js`) implementing `window.__harnessMotion`; shrinks wide lines. |
| `tools/video-captions.js` | CLI: `node tools/video-captions.js <project> <video-id> --style yellow|box|band`. |
| `tests/video-captions.test.js` | CP-01 to CP-06. |
| `tests/video-captions-render.test.js` | CP-07 to CP-13, including real transparent renders. |
| `docs/features/video-legendas/` | Dossier: BDD, style prototype (`03-prototype.html`), screenshots in `evidence/` and `_status.md`. |
