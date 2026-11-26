---
domain: backend
module: video
feature: video-captions
summary: Word captions layer: pure pages and visual states, plus the style prototype awaiting approval (EP-27.06).
paths: [ui/server/services/video-captions*.service.js, tests/video-captions.test.js, docs/features/video-legendas/**]
keywords: [video, captions, subtitles, pages, states, safe area, prototype, EP-27]
updated: 2026-11-26
---
# Video captions

Rules: `docs/harness-evolution/03-decisions/ADR-021-recorded-video-editing.md` (27.06 notes). The render page does not exist yet: it waits for the prototype approval.

| File | Responsibility |
|---|---|
| `ui/server/services/video-captions-layout.service.js` | Pure: words to `captions@1`, pages of at most two lines (pause and sentence breaks), contiguous visual states and their frame ranges. |
| `tests/video-captions.test.js` | CP-01 to CP-06. |
| `docs/features/video-legendas/` | Dossier: BDD, style prototype (`03-prototype.html`), screenshots in `evidence/` and `_status.md`. |
