---
domain: frontend
module: web
feature: video-partial
summary: Marking clips on the /video screen while the transcription still runs (EP-28.11).
paths: [ui/web/src/features/video/partial-model.ts, ui/web/src/islands/video/useTranscriptText.ts, ui/web/src/islands/video/EarlyMarkCard.tsx, ui/web/src/islands/video/PartialStatus.tsx, ui/web/src/islands/video/TranscriptLimit.tsx, ui/web/src/islands/video/partial.css, tests/video-transcribe-progress-model.test.js, tests/video-transcribe-progress-ui.test.js]
keywords: [video, partial, progressive, transcription, parcial, recortes, EP-28.11]
updated: 2026-12-01
---
# Video panel: unfinished transcription

| File | Responsibility |
|---|---|
| `ui/web/src/features/video/partial-model.ts`, `tests/video-transcribe-progress-model.test.js`, `tests/video-transcribe-progress-ui.test.js` | Marking while the transcription runs (EP-28.11): pure rules, their tests and the browser run of CP-02 to CP-04. |
| `ui/web/src/islands/video/useTranscriptText.ts` | Words and overview, polled while unfinished; `limitMs` says how far the text goes. |
| `ui/web/src/islands/video/EarlyMarkCard.tsx`, `PartialStatus.tsx`, `TranscriptLimit.tsx`, `partial.css` | Entry card, status of the unfinished transcription, limit note and their styles. |
