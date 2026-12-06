---
feature: video-entidades
story: EP-35.02
route: completa
updated: 2026-12-02
---
# video-entidades: entities as a criterion of the suggested clips

Started on 2026-12-02 after the EP-35.03 merge, at the user's request. Story: `../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.02-corte-por-entidade.md`.

## Stages
| Stage | Status | Reason | Artifact | Note |
|---|---|---|---|---|
| Start (start) | done | | this file | |
| Story (story) | done | | the story above | |
| BDD (bdd) | done | | `02-bdd.feature` | CP-01 to CP-04 automatic; CP-05 (filter) and CP-06 (live) manual |
| Prototype (prototype) | done | | `03-prototype.html` | Filter chips and entity tags; awaiting the person approval |
| Modeling (modeling) | skipped | Pure functions over an existing contract | | |
| Development (dev) | done | | `ui/server/services/video-suggest-entities.service.js` | The data side only; the filter in the list waits for the prototype |
| Tests (tests) | done | | `tests/video-suggest-entities.test.js` | 5 new pass; full suite 3855 tests, 2 fail under load (menu CP-06, project-meta CP-09) and both pass alone |
| Review (review) | done | | | Self review of the diff; no external reviewer |
| Commit and PR (commit-pr) | done | | branch `feat/ep-35-02-entidades` | Merged into main on 2026-12-02 with the person approval |

## Decisions
- The engine returns `entidades: [{nome, tipo}]` per moment. An entity is kept only if its normalised name (lower case, no accents) is a whole phrase in the speech of the chunk; names under 3 letters, repeats and more than 6 per moment are dropped. An unknown type becomes `conceito`.
- Grouping runs after all chunks, locally, with no extra engine call: same entity, at most 2 min between the points, and the group at most 3 min. A group that would pass 3 min stays as separate candidates until the series of EP-35.01 exists.
- The best score leads the title, hook and reason of the group; spans and entities are joined (up to 6).
- `Suggestion.entities` is validated strictly (up to 6, name 1 to 60 characters, known type).
- The filter by entity in the list (RF4, CP-05) was built on 2026-12-02 after the person approved the prototype: chips from the names of the pending suggestions (`ui/web/src/features/video/entity-filter.ts`, `EntityFilter.tsx`), entity tags on each suggestion, and a count line. Accepted and manual clips are never hidden. Rules tested in `tests/video-entity-filter.test.js`.
