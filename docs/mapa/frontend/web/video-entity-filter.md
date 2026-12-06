---
domain: frontend
module: web
feature: video-entity-filter
summary: Filter of the pending clip suggestions by entity, with entity tags on each suggestion (EP-35.02).
paths: [ui/web/src/features/video/entity-filter.ts, ui/web/src/islands/video/EntityFilter.tsx, ui/web/src/islands/video/SuggestedNote.tsx, tests/video-entity-filter.test.js]
keywords: [entidade, filtro, sugestao, recorte, chips, video, EP-35]
updated: 2026-12-02
---
# Video entity filter

| File | Responsibility |
|---|---|
| `ui/web/src/features/video/entity-filter.ts` | Pure rules: names to offer (once each, accents and case ignored), which clips stay visible, icon per type, count line. |
| `ui/web/src/islands/video/EntityFilter.tsx` | The chips ("Todas" plus one per name) and the count line, in the list of clips. |
| `ui/web/src/islands/video/SuggestedNote.tsx` | Shows the entity tags of a suggestion next to the reason and the hook. |
| `tests/video-entity-filter.test.js` | EP-35.02 CP-05. |
