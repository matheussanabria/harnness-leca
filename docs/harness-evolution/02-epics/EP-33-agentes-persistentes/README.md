---
id: EP-33
titulo: "Agentes persistentes: dominio de agentes com memoria, estado e rotinas proprias"
prioridade: P3
status: em-avaliacao
depende: [EP-23, EP-31]
tags: [harness-evolution, epico, agentes, memoria, openbot, avaliacao]
---

# EP-33: Agentes persistentes (em avaliacao)

[Voltar ao indice](../../00-index.md) | Relacionado: [EP-31 Browser Runtime](../EP-31-browser-runtime/README.md)

Status: **em avaliacao** (pedido do usuario em 2026-11-30). Sem historias. Decidir depois do MVP do EP-31 se vira epico ou se fica como referencia.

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

## Plano de avaliacao
1. Listar, com o usuario, 3 a 5 coisas que ele faz hoje no OpenBot e que gostaria de fazer no Harness.
2. Para cada uma, marcar se o Harness ja atende, atende com o EP-31, ou exige a entidade "agente persistente".
3. Se ao menos duas exigirem a entidade, escrever um ADR (agente como entidade: identidade, escopo de memoria, fila, permissoes) e quebrar em historias.

## Limites
- Replicar o **desenho**, nunca o codigo: o OpenBot usa a licenca PolyForm Noncommercial desde a v0.1.12.
- Sem acesso total por padrao: o Harness mantem aprovacao de acoes sensiveis, ao contrario do OpenBot (`approvalPolicy: never`).
