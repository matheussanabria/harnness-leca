---
id: EP-33
titulo: "Agentes persistentes: dominio de agentes com memoria, estado e rotinas proprias"
prioridade: P2
status: planejado
depende: [EP-23, EP-31]
tags: [harness-evolution, epico, agentes, memoria, openbot, avaliacao]
---

# EP-33: Agentes persistentes (em avaliacao)

[Voltar ao indice](../../00-index.md) | Relacionado: [EP-31 Browser Runtime](../EP-31-browser-runtime/README.md)

Status: **avaliado em 2026-11-30**: vira epico com escopo reduzido (ver "Veredito"). Historias listadas, ainda sem arquivo proprio; o ADR-023 (33.01) vem primeiro.

## Pergunta
O usuario usa o OpenBot, onde cada agente e um "colega" persistente: workspace proprio, conversa propria, memoria, fila de mensagens, rotinas agendadas e por webhook, e um navegador. Vale criar no Harness um dominio de **agente** com essa vida propria, em vez de agentes que so existem durante um chat?

## O que o Harness ja tem para isso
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

## Achados no codigo (2026-11-30)
- Agentes hoje sao os papeis do esquadrao DAI (`.agents/<id>/AGENT.md`, lidos por `tools/lib/dai.js`). Sao iguais em todo projeto.
- O template de projeto ja tem `projects/<slug>/agents/`, mas **nenhum codigo le essa pasta**.
- Rotinas (`tools/lib/routines.js`) aceitam `acao: prompt` com motor e modelo, mas nao sabem de qual agente sao, nao tem memoria propria e so disparam pelo Agendador do Windows.

## Avaliacao com os agentes do OpenBot (lista do usuario, 2026-11-30)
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

## Veredito
- 10 de 18 ja sao atendidos como papel ou skill: falta so poder **declara-los por projeto** com nome e instrucoes proprias.
- 7 precisam de agente persistente (P): **criterio atingido** (minimo era 2). Todos sao recorrentes: rodam sozinhos, lembram o que ja fizeram e entregam algo para a pessoa revisar.
- 4 precisam do navegador do EP-31; 2 precisam de conector com credencial, que depende do cofre (31.03).

Conclusao: **nao copiar o OpenBot inteiro.** O que falta e um "agente do projeto" leve: persona declarada, memoria propria, rotinas ligadas a ele e uma caixa de entregas. O resto ja existe.

## Historias propostas
| Id | Historia | Depende |
|---|---|---|
| 33.01 | ADR-023: agente como entidade do projeto (identidade, escopo de memoria, ferramentas permitidas, aprovacao) | - |
| 33.02 | Agentes do projeto: `projects/<slug>/agents/<id>/AGENT.md` levado aos quatro motores pelos adaptadores | 33.01 |
| 33.03 | Memoria por agente: escopo `agent` no `tools/memory.js`, com o mesmo contrato e indice | 33.01 |
| 33.04 | Rotina ligada a agente e agendador dentro do engine host (sem depender do Agendador do Windows) | 33.02, EP-23 |
| 33.05 | Caixa de entregas do agente: cada execucao gera uma entrega para aprovar, editar ou descartar | 33.04 |
| 33.06 | Conectores com credencial (Gmail, Todoist) via MCP e cofre | 31.03 |
| 33.07 | Importar personas do OpenBot (so instrucoes do proprio usuario; formato a verificar) | 33.02 |

**Piloto sugerido:** Radar de Atualidades. E recorrente, so leitura, de baixo risco e alimenta as frentes de conteudo (EP-26 a EP-30). Funciona com fontes RSS ou web sem login e usa o navegador do EP-31 quando ele existir.

**Ordem com o EP-31:** 33.01 a 33.05 nao dependem do EP-31 e podem andar em paralelo. So 33.06 espera o cofre (31.03).

## Limites
- Replicar o **desenho**, nunca o codigo: o OpenBot usa a licenca PolyForm Noncommercial desde a v0.1.12.
- Sem acesso total por padrao: o Harness mantem aprovacao de acoes sensiveis, ao contrario do OpenBot (`approvalPolicy: never`).
