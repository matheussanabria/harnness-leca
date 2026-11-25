---
feature: perfil-negocio
story: EP-26.02
route: completa
updated: 2026-11-24
---
# perfil-negocio: Business profile and brand kit (EP-26.02)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.02-perfil-negocio-kit-marca.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | new section in the existing side panel, same controls as the 26.01 prototype | | |
| Modeling (modeling) | done | | `../../mapa/backend/content/business-profile.md` | profile file in context/ so every engine sees it; palette stored in meta.paleta so render and export stay pure |
| Development (dev) | done | | `ui/web/src/features/carousel/brand.ts` | backend delegated to a Sonnet subagent with a closed brief, reviewed in session (413 message fixed) |
| Tests (tests) | done | | `tests/business-profile.test.js`, `tests/carousel-brand*.test.js` | CP-01 to CP-08 automated; CP-09 manual |
| Review (review) | open | | | waiting for the user |
| Commit and PR (commit-pr) | open | | | |
