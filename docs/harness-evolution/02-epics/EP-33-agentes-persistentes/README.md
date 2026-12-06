---
id: EP-33
titulo: "Agentes persistentes: memoria em camadas, autonomia controlada, workflows e navegador proprios"
prioridade: P2
status: planejado
depende: [EP-13, EP-23, EP-31]
adr: [ADR-025, ADR-026, ADR-027]
tags: [harness-evolution, epico, agentes, memoria, openbot, avaliacao]
---

# EP-33: Agentes persistentes

[Voltar ao indice](../../00-index.md) | Relacionado: [EP-31 Browser Runtime](../EP-31-browser-runtime/README.md)

Status: **escopo completo escolhido em 2026-12-03** (substitui o veredito reduzido de 2026-11-30). Plano e prototipo aguardando validacao; nada implementado. Decisao tecnica: [ADR-025](../../03-decisions/ADR-025-persistent-agents.md). Prototipo: [tela do agente](../../../features/agentes-persistentes/03-prototype.html).

## Objetivo
Agentes com identidade propria, que trabalham sozinhos dentro de limites, lembram o que fizeram em cada projeto e tem skills, workflows e navegador proprios. Replicamos o desenho do OpenBot, nunca o codigo (licenca PolyForm Noncommercial).

**Base arquitetural (2026-12-03):** o DAI define, o Harness executa, o OpenBot e referencia ([ADR-026](../../03-decisions/ADR-026-dai-contracts-as-base.md), [diagnostico](../../../features/agentes-persistentes/discovery/DISCOVERY_REPORT.md)). O levantamento no fim deste arquivo e anterior: `tools/lib/layers/` ja le `projects/<slug>/agents/`.

## MVP (revisto em 2026-12-04)
Substitui as decisoes anteriores onde houver conflito: o **editor visual entra no MVP**.

| Ordem | Entrega | Historias |
|---|---|---|
| 1 | Contrato de agente v3 no `harness-dai` (modelo, reserva, permissoes, rotinas, orcamento) | 33.01 |
| 2 | Primeiro recorte aprovado: `frontend-engineer` com memoria por projeto e licoes aprovadas | 33.04, 33.05 |
| 3 | Tela de agentes e sincronizacao Harness, DAI, Claude Code | 33.02, 33.03 |
| 4 | Importar os agentes do OpenBot para o formato v3 | 33.18 |
| 5 | Editor visual e execucao sequencial (ADR-028 antes) | 33.14 |

A numeracao nao indica mais a ordem. Execucao autonoma de ferramentas continua dependendo de 33.09 e 33.10.

**Migracao do OpenBot (verificado em 2026-12-04):** o banco local tem **1 agente** (Matthew). Ha um servidor remoto cadastrado, onde os demais provavelmente estao; nao foi acessado.

## Decisoes do usuario (2026-12-03)
1. Escopo completo.
2. Autonomia padrao **L2**.
3. Toda licao que passa de um projeto para o oficio do agente e **aprovada uma a uma** no comeco.
4. Editor visual de workflows **no MVP** (revisto em 2026-12-04; antes, fase 6).
7. Contrato do DAI atualizado (v3); agentes criados no Harness sincronizam para o DAI e dele para o Claude Code.
8. Agentes do OpenBot migrados para o formato do DAI.
9. Agentes do DAI tambem ganham memoria propria. Primeiro recorte e ADRs 025 e 026 aprovados.
5. Agentes **globais** e agentes **especificos de um projeto**.
6. Futuro painel para controlar acoes e o nivel de permissao de cada acao por agente.

## Requisitos da revisao do prototipo (2026-12-04)
| Tema | Requisito |
|---|---|
| Modelos | Motor, modelo (com padrao do motor) e esforco separados para principal e reserva |
| Uso | Filtros e graficos por periodo, projeto, workflow, artefato, tool, MCP e motor |
| Auditoria | Por acao: o que, quando, como, onde, por que, com quem, para quem, permissao aplicada, custo e resultado; exportavel |
| Limites | Tetos por execucao, dia e mes, tokens e duracao |
| Memoria | Mostrar onde cada camada fica, quem le e quem grava; compartilhar com o projeto sob aprovacao |
| Relacionamentos | Gerir quem o agente aciona, para quem entrega e quem revisa, com permissao por relacao; dominios, ambientes e projetos |
| Aparencia | Seletor de cor por amostras; padrao de avatares a definir (gerador do Google Flow) |
| Workflows | No de audio; propostos tambem ferramenta MCP, navegador e esperar (a confirmar) |

A auditoria completa depende de registrar o motivo e a relacao na propria execucao (33.06 e 33.10): nao se reconstroi depois.

## Execucao e ambientes (2026-12-04)
Modelo hibrido aprovado ([ADR-027](../../03-decisions/ADR-027-agent-execution-environments.md)). Proximos passos: [plano da proxima sessao](../../../features/agentes-persistentes/PLAN-nova-sessao.md).

## Memoria
| Camada | Quem enxerga | Observacao |
|---|---|---|
| Oficio do agente | O agente, em qualquer projeto | So entra por aprovacao; agente de projeto nao tem |
| Agente no projeto | O agente, naquele projeto | Historico do que fez |
| Projeto | Todos os agentes do projeto | Ja existe (EP-13) |
| Global | Todos | Ja existe (EP-13) |

## Autonomia e permissoes
| Nivel | O agente |
|---|---|
| L0 | Propoe; a pessoa executa |
| L1 | Executa apos aprovacao |
| L2 (padrao) | Faz sozinho o reversivel, dentro de escopo e orcamento |
| L3 | Executa workflows aprovados, com pontos de checagem |
| L4 | Ampliada, somente apos avaliacao formal |

Cada classe de acao resolve para **permitir**, **perguntar** ou **negar**. O nivel e um preenchimento inicial dessas escolhas. O projeto so pode restringir. Enviar, publicar, pagar, apagar e ler segredo nunca comecam como permitido. O agente nao altera as proprias permissoes.

## Fases e historias
Ids novos substituem os 33.01 a 33.07 anteriores, que nao tinham arquivo proprio. Rota completa em todas, salvo indicacao.

| Id | Fase | Historia | Depende |
|---|---|---|---|
| 33.01 | 1 | Contrato de agente v3 no DAI (modelo e reserva, permissoes, rotinas) | ADR-025 |
| 33.02 | 1 | Agentes levados aos quatro motores pelos adaptadores | 33.01 |
| 33.03 | 1 | Tela de agentes: lista, criar, editar, publicar, arquivar | 33.01 |
| 33.04 | 2 | Memoria do agente por projeto no `tools/memory.js` | 33.01 |
| 33.05 | 2 | Oficio do agente: proposta de licao, aprovacao uma a uma, recusa de dado de projeto | 33.04 |
| 33.06 | 3 | Sessoes, fila, pausa e retomada no engine host; versao do agente registrada em cada execucao | 33.01 |
| 33.07 | 3 | Rotinas e webhook assinado ligados ao agente | 33.06 |
| 33.08 | 3 | Caixa de entregas: aprovar, editar ou descartar | 33.06 |
| 33.09 | 4 | Spike: o que cada motor consegue bloquear ou perguntar | 33.01 |
| 33.10 | 4 | Politica por acao aplicada na execucao, orcamento e trilha | 33.09, 33.06 |
| 33.11 | 4 | Painel de permissoes: matriz agente x acao x projeto (CRUD) | 33.10 |
| 33.12 | 5 | Navegador proprio: perfil e sessoes por agente | 33.10, 31.03, 31.04, 31.07 |
| 33.13 | 5 | Conectores com credencial (Gmail, Todoist) via MCP e cofre | 33.10, 31.03 |
| 33.14 | 6 | Editor visual de workflows com os 10 tipos de no (candidato a epico proprio) | 33.06, EP-08 |
| 33.15 | 7 | Camada cognitiva observacional: experiencias com origem e data | 33.06 |
| 33.16 | 7 | Hipoteses com evidencias a favor e contra, reflexao sob demanda | 33.15 |
| 33.17 | 7 | Autorrepresentacao operacional e experimentos comparados com linha de base | 33.16 |
| 33.18 | 8 | Importar os agentes do OpenBot: piloto com 2 ou 3, depois os demais | 33.02, 33.05, 33.07 |
| 33.19 | 2 | Indice SQLite da memoria e marca essencial (antes da 33.06) | 33.04, 33.05 |

**Piloto:** Radar de Atualidades (recorrente, so leitura, baixo risco).

## Riscos
| Risco | Medida |
|---|---|
| Dado de um cliente aparecer em outro projeto | So o oficio cruza projetos, e por aprovacao |
| Motor ignorar a permissao | Sem como aplicar, a ferramenta nao e entregue (33.09) |
| Pagina ou e-mail instruir o agente | Conteudo externo e dado; regras da 31.06 |
| Custo sem controle em execucao autonoma | Orcamento por execucao e por agente (33.10) |
| Aprovacoes demais | Medir o volume antes de pensar em automatizar |

## Referencia: levantamento de 2026-11-30
### O que o Harness ja tem para isso
| Capacidade do OpenBot | No Harness | Situacao |
|---|---|---|
| Memoria por agente | Memoria por projeto e global (`tools/memory.js`) | Existe, mas o escopo e o projeto, nao o agente |
| Estado e historico em SQLite com projecoes | Diario de execucoes e `chat-runs` (EP-23), SQLite (EP-17) | Existe |
| Host que quase nunca reinicia | Engine host com dreno (EP-23) | Existe |
| Fila de mensagens por agente, pausa e retomada | Nao | Falta |
| Rotinas agendadas e por webhook | Rotinas por projeto, so Agendador do Windows; sem webhook | Parcial |
| Varios provedores | Claude Code, Codex, Gemini, OpenCode | Existe |
| Navegador do agente | EP-31 | Planejado |
| Perfis de agente (papeis) | Esquadrao DAI (`.claude/agents/*.md`) | Existe como papel, sem identidade persistente |

### Achados no codigo (2026-11-30)
- Agentes hoje sao os papeis do esquadrao DAI (`.agents/<id>/AGENT.md`, lidos por `tools/lib/dai.js`). Sao iguais em todo projeto.
- O template de projeto ja tem `projects/<slug>/agents/`, mas **nenhum codigo le essa pasta**.
- Rotinas (`tools/lib/routines.js`) aceitam `acao: prompt` com motor e modelo, mas nao sabem de qual agente sao, nao tem memoria propria e so disparam pelo Agendador do Windows.

### Avaliacao com os agentes do OpenBot (lista do usuario, 2026-11-30)
Legenda: **J** ja atende (skill, papel DAI ou epico de conteudo); **N** precisa do navegador (EP-31); **P** precisa de agente persistente (rotina recorrente, memoria propria, historico de entregas); **I** precisa de conector externo com credencial.

| Agente | Precisa | Onde o Harness ja ajuda |
|---|---|---|
| Radar de Atualidades | P, N | Rotina `prompt`; falta lembrar o que ja sugeriu |
| Curador de Referencias | P | Contexto do projeto; falta acervo proprio do agente |
| Newsletter | P, N | Rotina `prompt` |
| Diretor de Arte IA | J | `carousel-design`, `ai-video-motion-ux`, Atelier |
| Dev Front-end Criativo | J | Atelier, `frontend-engineer`, motion (EP-24) |
| Auditor Digital | N | `accessibility-audit`; falta visitar o site |
| Ata de Reuniao | J | EP-29 (backlog), transcricao do EP-27 |
| Tarefas (Todoist) | I, P | MCP por projeto (`tools/lib/project-mcp.js`) |
| Documentador | J | Transcricao do EP-27 |
| Caixa de Entrada | I, P | Nada; precisa de Gmail e cofre (31.03) |
| Editor de Video | J | EP-27, EP-28 |
| Social Media | P | EP-26 carrosseis; falta calendario com estado |
| Copywriter | J | `carousel-copy` |
| Trafego | J | Papel de produto; sem API de anuncios (fora de escopo) |
| Designer | J | `carousel-design`, Atelier |
| Estrategista | J | `product-strategy` |
| Pesquisador | N | `deep-research` |
| Flop | J | `sdlc-orchestrator`, `/catalogo` |
