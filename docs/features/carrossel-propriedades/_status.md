---
feature: carrossel-propriedades
story: EP-26.16
route: completa
updated: 2026-11-25
---
# carrossel-propriedades: propriedades de cada camada e alças no slide (EP-26.16)

| Stage | Status | Reason | File | Note |
|---|---|---|---|---|
| Start (start) | done | | `_status.md` | pedido do usuário após testar a dock da 26.15 |
| Story (story) | done | | `../../harness-evolution/02-epics/EP-26-carrosseis/26.16-propriedades-da-camada.md` | |
| BDD (bdd) | done | | `02-bdd.feature` | |
| Prototype (prototype) | n/a | o desenho é o painel do Ateliê que o usuário enviou como referência | | |
| Modeling (modeling) | done | | `../../mapa/frontend/canvas/canvas-carousel-dock.md` | `slide.estilos` por camada, limpo ao carregar |
| Development (dev) | done | | `ui/web/src/features/carousel/estilo.ts` | núcleo puro, blocos de campos, alças no slide, dock com abas |
| Tests (tests) | done | | `tests/carousel-estilo.test.js` | CP-01 a CP-06 automatizados; CP-07 manual |
| Review (review) | open | | | aguardando o usuário |
| Commit and PR (commit-pr) | open | | | |