---
id: EP-36
titulo: "Governança e rastreabilidade do repositório Harness"
prioridade: P0
status: planejado
depende: []
tags: [harness-evolution, epico, governanca, scrum, rastreio, mapa-camadas]
---

# EP-36: Governança e rastreabilidade do repositório Harness

[Voltar ao índice](../../00-index.md) · [Plano de 2026-12-02](../../../PLAN-priorizacao-2026-12-02.md)

## Objetivo
Dar ao próprio Harness a mesma definição clara que o projeto saude-dispensacao tem: todas as histórias no quadro do Scrum, um único lugar para cada regra, um contrato de agentes, skills e workflows, e a configuração que permite gerar o mapa em camadas e mostrar quais telas não têm protótipo no Ateliê.

## Por que existe
Levantamento de 2026-12-02:
- O quadro tem 83 cartões; o índice tem 251 histórias. 58 abertas e as 161 concluídas não estão no quadro, os épicos do quadro não são os EP-xx e 43 cartões não têm épico. O índice também erra para o outro lado: mostrava EP-22 com 0/6 quando 22.01 a 22.04 já estavam na `main`.
- As regras vivem em `CLAUDE.md`, `global/instructions.md`, `projects/harness-leca/instructions.md`, `docs/delivery/rota-curta.md` e nas memórias, com contradições: o `global` ainda manda editar o `MAPA.md`; dois limites de linhas (150-250 e 250-300); idioma dos docs sem regra; ADR-011 cita Vite, mas os testes são só `node:test`.
- O Harness herda 18 agentes, 62 skills e 4 workflows do DAI e tem 9 skills de projeto em `.agents/skills/` (fora de `projects/harness-leca/skills/`, que está vazia). Quatro sobrescrevem a versão do DAI sem justificativa registrada.
- Não há `rastreio.config.json` nem `harness-gates.json` do Harness, e os adapters de rastreio cobrem junit, karma, pytest e postman, não `node:test`. O `layer-map-exporter` supõe uma API Spring. Nenhum dos 83 dossiês em `docs/features/` tem `mapa-camadas.json`.

## Referência
O modelo é o projeto saude-dispensacao: `projects/saude-dispensacao/{instructions.md,rastreio.config.json}` e, no repositório dele, `harness-gates.json`, `MAPA.md` e `doc/sistema/features/<slug>/{rastreio.yml,regras.md,mapa-camadas.json,_status.md}`. Nada do comportamento do saude-dispensacao pode mudar.

## Histórias
| ID | História | Prioridade | Depende de |
|---|---|---|---|
| [36.01](36.01-scrum-espelha-indice.md) | O quadro do Scrum espelha o índice de épicos | P0 | nenhuma |
| [36.02](36.02-catalogo-unico-de-regras.md) | Catálogo único de regras do repositório | P0 | nenhuma |
| [36.03](36.03-contrato-de-camadas.md) | Contrato de agentes, skills e workflows e regra de sobrescrita | P1 | 36.02 |
| [36.04](36.04-rastreio-do-harness.md) | Configuração de rastreio do Harness e adapter `node:test` | P1 | 36.02 |
| [36.05](36.05-mapa-em-camadas-e-telas.md) | Inventário de telas, protótipos e mapa em camadas (piloto) | P1 | 36.01, 36.04 |
| [36.06](36.06-gate-de-governanca.md) | Gate de governança no `done-check` | P2 | 36.02, 36.03 |
| [36.07](36.07-main-livre-para-merge.md) | O main fica livre para merge com vários chats em paralelo | P0 | nenhuma |

## Fora do escopo
- Mudar o caminho do Jira snapshot ou o resolver do Scrum.
- Traduzir documentos existentes (só sob pedido).
- Paginar a raia "concluído" do quadro da sprint: só se a importação deixar o quadro lento; vira história própria.
