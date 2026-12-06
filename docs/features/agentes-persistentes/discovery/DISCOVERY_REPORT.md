# Discovery: unificar DAI, Harness e OpenBot

> **Revisto em 2026-12-04:** o `runtime.yaml` deu lugar ao contrato v3 no DAI e o editor visual entrou no MVP. Vale o [ADR-026](../../../harness-evolution/03-decisions/ADR-026-dai-contracts-as-base.md) e o MVP do README do EP-33.

Data: 2026-12-03. Fontes lidas: `harness-dai` (commit 8098591), branch `main` do Harness (7945f656), o documento [INPUT](INPUT_agent_ecosystem_architecture.md) e o pacote `harness_dai_context_pack`. O OpenBot **nao foi inspecionado por dentro**: o que se sabe vem dos documentos do usuario.

Leitura por amostragem: metamodelo, contratos de agente e workflow, politicas de memoria, roteamento e adaptacao, um manifest de agente, e os modulos do Harness citados na matriz. Nao li as 46+ skills nem rodei testes ou validadores.

## Resposta curta
Nao sao tres arquiteturas a fundir. Sao tres papeis:

| Peca | Papel na arquitetura unificada |
|---|---|
| **DAI** | Definicoes: o que e um agente, skill, workflow, regra e politica. Contratos portaveis e versionados em Git |
| **Harness** | Runtime: onde o agente roda, com estado, memoria, permissoes aplicadas, filas, navegador e telas |
| **OpenBot** | Referencia de capacidades. Nenhum codigo, contrato ou dependencia |

Regra de unificacao: **o contrato do DAI nao e substituido; o que o runtime precisa a mais fica num arquivo do Harness ao lado dele** (ADR-026).

## Achados que mudam o plano
1. **Ja existe contrato de agente** (DAI, `contract: 2`): identidade, 5W2H, skills, regras, ferramentas, limites, autonomia, saidas, memoria. O `agent@1` que eu havia proposto no EP-33 duplicaria isso. Corrigido.
2. **As camadas DAI, global e projeto ja existem** para skills, agentes e workflows (`tools/lib/layers/`). O EP-33 dizia que nenhum codigo lia `projects/<slug>/agents/`; isso esta desatualizado.
3. **A precedencia atual nao serve para permissoes.** Na resolucao por camadas o item mais especifico **substitui** o outro pelo id. Um agente de projeto poderia ampliar permissoes. Permissao tem de ser a intersecao das camadas.
4. **Sao dois grupos diferentes de 18.** O DAI tem 18 agentes de desenvolvimento (pastas em `.agents/`; o metamodelo ainda diz 17). Os 18 do OpenBot sao de conteudo e produtividade. Nao ha nome em comum: a migracao soma, nao converte.
5. **O DAI trata o agente como sem estado** ("subagent stateless", metamodelo 7). Memoria por agente e decisao nova e precisa entrar no metamodelo.
6. **Todos os agentes DAI tem `commit: false` e `deploy: false`**, e D6 diz que commit, PR e deploy sempre pedem confirmacao. Isso vale tambem em L3 e L4.
7. **Politica de memoria compativel:** subagente sugere, quem grava e a sessao principal. A aprovacao de licoes que voce decidiu encaixa nisso. Porem ela cita a auto-memory do Claude Code, que os outros motores nao tem.
8. **O contrato de workflow do DAI e uma maquina de estados**, em um YAML restrito (sem lista de objetos). Um grafo de nos do editor visual nao cabe nele.
9. **Workflows existem em dois lugares:** manifests do DAI e uma lista em JavaScript no Harness (`workflow-definitions.js`). E ha uma terceira lista de atalhos em `tools/lib/dai.js`.
10. **Aprovacoes e permissoes estao espalhadas:** cartoes de permissao so do Claude (`tools/lib/permissions.js`), aprovacao de workflow, de video, e a politica do navegador.

## Inventario de reuso
| Necessidade | Ja existe | Falta |
|---|---|---|
| Definicao de agente, skill, regra | DAI + validadores | Campos de runtime |
| Camadas e escopo | `tools/lib/layers/` | Intersecao de permissoes |
| Levar a cada motor | `tools/lib/export/`, export do DAI | Agentes com permissao por motor |
| Memoria | `tools/lib/memory/`, politica do DAI | Escopo de agente, fila de licoes |
| Modelos e reserva | `tools/lib/engines/`, `tools/lib/routing/`, HIA, 9Router | Politica por agente |
| Execucao persistente | Engine host, diario de eventos | Sessao e fila por agente |
| Workflows | `services/orchestration/` (execucao, idempotencia, aprovacao) | Grafo, condicao, editor |
| Rotinas | `tools/lib/routines.js` | Ligacao ao agente, agendador no host, webhook |
| Persistencia | SQLite, migracoes ate 030 | Tabelas de agente e execucao |
| Navegador e ferramentas | `harness-browser` (MCP), MCP por projeto | Perfil por agente, cofre (31.03) |

## Divergencias entre o documento e o que voce ja decidiu
| Tema | Documento | Decidido no chat | Proposta |
|---|---|---|---|
| Editor de workflow | MVP ja inclui editor minimo (fase 4) | Fase 6 | Manter fase 6; ate la, workflow em manifest |
| Memoria | Fase 6 | Plano atual: fase 2 | Manter fase 2: e o que voce pediu primeiro |
| Numeracao de ADR | ADR-001 a 010 | Repositorio ja passou do 024 | Renumerar a partir do 025 |
| Entregas do discovery | Pasta `ADR/` | ADRs em `03-decisions/` | Usar a pasta do repositorio |

## Decisoes tecnicas
| ADR | Tema (numero do documento) | Estado |
|---|---|---|
| 025 | Escopos, camadas de memoria, permissoes, L0 a L4 (002, 003, 007) | Escrito, proposto |
| 026 | DAI como contrato base e sidecar de runtime (001) | Escrito, proposto |
| 027 | Contrato de ferramenta e MCP (004) | A escrever apos o spike 33.09 |
| 028 | Grafo de workflow x contrato de estados do DAI (005) | A escrever antes da fase 6 |
| 029 | Persistencia e ciclo de vida da execucao, filas e agendador (006, 009) | A escrever na fase 3 |
| 030 | Modelo principal e reserva por agente (008) | A escrever na fase 1 |
| 031 | Isolamento da camada cognitiva (010) | A escrever antes da fase 7 |

Os ADRs 027 a 031 **nao foram escritos**: dependem de medicao ou ficam longe no roteiro.

## Riscos
| Risco | Tratamento |
|---|---|
| Alterar contrato do DAI quebra o export para `~/.claude` | Sidecar; nenhum campo novo no manifest |
| Um motor nao aplicar `perguntar` ou `negar` | Spike 33.09; sem aplicacao, sem ferramenta |
| Dado de um projeto chegar a outro | So licao aprovada cruza projetos |
| `harness-dai` e repositorio separado e somente leitura para o Harness | Mudancas no DAI viram PR proprio, com sua aprovacao |
| Estimativas | Nao ha dados para estimar prazo; so o tamanho relativo no roteiro |

## Duvidas para voce
1. Onde nasce um agente criado pela tela: na camada `global/` do Harness (recomendado) ou dentro do `harness-dai`?
2. O editor visual continua na fase 6, apesar de o documento o colocar no MVP?
3. Os agentes DAI tambem ganham memoria propria (recomendado: sim, comecando por frontend-engineer), ou so os criados no Harness?
4. Como exportar os agentes do OpenBot? Localmente achei so uma pasta de agente em `~/OpenBot/Agents`.
