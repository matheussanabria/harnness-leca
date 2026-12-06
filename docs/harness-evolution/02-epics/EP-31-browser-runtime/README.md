---
id: EP-31
titulo: "Browser Runtime: automacao de navegador em segundo plano para agentes"
prioridade: P1
status: planejado
depende: [EP-17, EP-23, EP-25]
adr: [ADR-022]
tags: [harness-evolution, epico, browser, playwright, mcp, fila, evidencias, proposto]
---

# EP-31: Browser Runtime

[Voltar ao indice](../../00-index.md) | Produto que valida este epico: [EP-32 Accounting Intelligence](../EP-32-accounting-intelligence/README.md) | Decisao de stack: [ADR-022](../../03-decisions/ADR-022-browser-runtime.md)

Status: **planejado em 2026-11-30**; decisoes do usuario registradas abaixo. **31.00 aceita em 2026-11-30**: interface do agente e camada propria sobre playwright-core ([relatorio](../../../features/ep-31-browser-spike/report.md), ADR-022 decisao 4). 31.01, 31.02 e 31.05 aceitas em 2026-12-01 (31.05 adiantada antes da 31.03 por decisao do usuario). 31.06 aceita em 2026-12-02. 31.04 aceita em 2026-12-04.

**Como ligar o servidor MCP a um motor:** `node tools/browser-mcp.js --config <claude|codex|gemini|opencode>` imprime o trecho e onde cola-lo; o engine host precisa estar rodando (`npm run host`). Nada e gravado automaticamente.

## Origem
Documento mestre "Harness: Browser Automation & Accounting Intelligence" (v1.0, enviado pelo usuario em 2026-11-30). Ele pede primeiro o diagnostico (Fase 0) e so depois a implementacao. Este README e o diagnostico e a proposta consolidada; a separacao pedida pelo documento fica preservada: **o Browser Runtime e infraestrutura do Harness, o Accounting Intelligence e um produto construido sobre ela.**

## Objetivo
Qualquer agente (Claude Code, Codex, Gemini, OpenCode) ou rotina do Harness pede uma automacao de navegador; ela roda em segundo plano, sobrevive ao fechamento da interface, guarda evidencias e para para pedir uma pessoa quando precisa (login, CAPTCHA, acao sensivel).

## Diagnostico (Fase 0, 2026-11-30)

### O que ja existe e sera reaproveitado
| Capacidade | Onde | Situacao | Uso no Browser Runtime |
|---|---|---|---|
| Abrir Chrome/Edge instalado com Playwright | `tools/gates/g13/navegador.mjs` | Implementado | Padrao de lancamento (chrome, msedge, caminhos conhecidos) |
| Sessao autenticada salva fora do repo (`storageState`) | G13 `--entrar` | Implementado, so arquivo | Base das sessoes; falta cifrar e expirar |
| Captura headless com allowlist de origem | `ui/server/services/motion-export-capture.service.js` | Implementado, testado com Chrome real | Politica de dominios e escrita atomica |
| Fila persistente com estados e `interrupted` | `ui/server/services/video-queue.service.js`, `db/repos/video-jobs.repo.js`, migracoes 027/028 | Implementado | Modelo da tabela `browser_jobs` |
| Diario de eventos gravado antes de publicar, SSE com attach | `chat-run-journal.service.js`, `chat-run-registry.service.js` | Implementado (EP-23.02) | Eventos de execucao e acompanhamento ao vivo |
| Processo de longa vida com dreno antes de reiniciar | `ui/engine-host.js`, `services/engine-host/*` | Implementado (EP-23 encerrado) | Dono do worker de navegador |
| SQLite como sistema de registro | `ui/server/db/*`, ADR-012 | Implementado (17.01, 17.02) | Persistencia de jobs, sessoes e aprovacoes |
| Registro de artefatos com dono e historico | migracoes 025/026 (EP-25.03) | Implementado | Evidencias (screenshot, download, HAR, log) |
| Fila de aprovacao com eventos | `orchestration/workflow-approval.service.js` | Implementado (EP-08.05) | Aprovacao de acoes sensiveis |
| Rotinas com idempotencia por janela | `orchestration/routine-runner.service.js`, `tools/run-scheduled.js` | Implementado | Agendamento (nova acao `browser`) |
| Sanitizador que remove segredos dos eventos | `ui/server/services/events/event-*.js` | Implementado | Logs sem credenciais |
| Seletor de hosts (local, VPS) | `host-registry.js` (EP-23.06) | Implementado | Escolher onde a automacao roda |
| Tunel Cloudflare e PIN remoto | `tools/tunnel.js`, `remote.controller.js` | Implementado | Acesso ao painel, nunca ao navegador |

### Lacunas
1. Nao ha fila generica: a do motion fica em memoria e a do video e especifica.
2. `playwright-core` e so `devDependency`; nao ha instalacao gerenciada de navegador nem pool de contextos.
3. Sessoes autenticadas sem cifragem, sem registro por site e sem expiracao.
4. **Nao ha cofre de segredos** (o "vault" do mapa e o Obsidian). Bloqueia qualquer credencial de portal.
5. Nenhum servidor MCP expoe ferramentas do Harness aos agentes (o Harness so consome MCP).
6. Trilha de auditoria encadeada e RBAC (EP-17.05, 17.06) estao so planejados.
7. Aprovacoes espalhadas em tres mecanismos (workflow, video, permission-mcp).
8. Agendador depende do Agendador de Tarefas do Windows e de lista fixa de acoes.
9. Docker e VPS (ADR-020, EP-25.08/09) ainda sao proposta.

### OpenBot: o que o documento assume e o que foi verificado
O documento trata o OpenBot como sistema ja integrado. No repositorio ele so aparece como **referencia de desenho** do EP-23. Leitura publica de `nightly-labs/openbot` em 2026-11-30:
- App desktop Electron, com SQLite proprio; navegador embutido controlado direto por CDP (nao usa Playwright nem Agent Browser).
- Entrada externa documentada: so webhooks assinados (HMAC) que disparam rotinas. **Nao foi confirmada API para iniciar ou consultar execucoes.**
- Release notes citam servidores MCP por agente: e provavel que um agente do OpenBot consiga **consumir** um servidor MCP do Harness. Nao confirmado (docs com erro 503).
- Agentes rodam com acesso total e sem aprovacao apos o primeiro consentimento.
- **Licenca PolyForm Noncommercial 1.0.0** desde a v0.1.12. Uso comercial pede licenca da Synthetify Labs.

Consequencia: a integracao com o OpenBot vira "o Harness publica um servidor MCP; qualquer cliente MCP, inclusive o OpenBot, pode usa-lo". Nao se escreve codigo especifico para o OpenBot.

## Arquitetura proposta
```mermaid
flowchart LR
  A[Agente: Claude/Codex/Gemini/OpenCode/OpenBot] -->|MCP stdio| M[harness-browser MCP]
  U[Painel Browser Automation] -->|HTTP + SSE| W[Servidor web]
  R[Rotina agendada] --> W
  M -->|HTTP loopback + token| H[Engine host]
  W --> H
  H --> Q[(SQLite: browser_jobs, browser_sessions, approvals)]
  H --> K[Worker Playwright]
  K --> P[Contexto isolado por job]
  P --> X[Site externo]
  K --> E[Evidencias no registro de artefatos]
  K --> J[Diario de eventos -> SSE]
  K -->|login, CAPTCHA, acao sensivel| AP[Aprovacao / REQUIRES_INPUT]
```

Fluxo: o pedido vira um `browser-job@1` validado, gravado como `QUEUED`; o worker do engine host executa num contexto isolado, grava cada passo no diario antes de publicar, anexa evidencias e termina em `SUCCEEDED`, `FAILED` ou `CANCELLED`. Login, CAPTCHA e acoes da lista sensivel levam a `REQUIRES_INPUT` ou `WAITING_APPROVAL`. Execucao cortada fica `INTERRUPTED` e **nunca e repetida sozinha** quando o passo era uma submissao externa.

## Historias propostas
| Id | Historia | Rota | Depende |
|---|---|---|---|
| 31.00 | Spike: Playwright proprio x Agent Browser como interface do agente, medindo tokens por tarefa, robustez e Windows | Curta (doc) | - |
| 31.01 | Contrato `browser-job@1` e tabelas `browser_jobs`/`browser_job_events` (modelo do `video_jobs`) | Completa | 17.01 |
| 31.02 | Worker no engine host: fila, prioridade, timeout, cancelamento, `INTERRUPTED` sem repeticao automatica | Completa | 31.01, EP-23 |
| 31.03 | Cofre de segredos local (cifrado, fora do contexto do LLM) e sessoes por site com expiracao | Completa | 31.01 |
| 31.04 | Evidencias: screenshot, download, HAR, log e resultado estruturado ligados ao registro de artefatos | Completa | 31.02, 25.03 |
| 31.05 | Servidor MCP `harness-browser` para os quatro motores (iniciar, consultar, acompanhar, resultado, evidencias, cancelar) | Completa | 31.02 |
| 31.06 | Politica de dominios, defesa contra prompt injection da pagina, parada em login/CAPTCHA (`REQUIRES_INPUT`) | Completa | 31.02 |
| 31.07 | Aprovacao de acoes sensiveis reaproveitando `workflow-approval` (sem quarto mecanismo) | Completa | 31.02 |
| 31.08 | Painel Browser Automation Center (ilha React): fila, execucoes, evidencias, aprovacoes, sessoes | Completa | 31.04, 31.07 |
| 31.09 | Agendamento: acao `browser` nas rotinas, com idempotencia por janela | Completa | 31.02 |
| 31.10 | (Adiado) Worker headless em VPS (Docker) | Completa | 25.08, 25.09 |
| 31.14 | Screenshot visivel ao agente: imagem MCP em vez de base64 em texto | Completa | 31.04, 31.11 |
| 31.15 | Evidencia clicavel no chat, servida pelo Harness | Completa | 31.04, 31.11 |

**MVP (Fase 1 do documento):** 31.00 a 31.06. Criterio: um agente pede pelo MCP uma consulta numa pagina publica, o usuario fecha a interface, e depois recupera resultado e screenshot; a execucao aparece com agente, motor, URL, inicio, fim e evidencias.

## Decisoes do usuario (2026-11-30)
1. **OpenBot:** o usuario usa o OpenBot. Ele entra como cliente do servidor MCP (31.05), sem codigo especifico. A ideia de um dominio de agentes persistentes no estilo do OpenBot fica em avaliacao no [EP-33](../EP-33-agentes-persistentes/README.md).
2. **Stack:** ADR-022 aceito; usar a infraestrutura atual.
3. **Piloto local.** O MVP roda no engine host da maquina do usuario. 31.10 (VPS) fica adiada; certificado A3 e redes internas ja sao atendidos pelo worker local.
4. **Prioridade:** a definir; o impacto nas frentes abertas esta abaixo.

## Impacto nas frentes abertas (verificado em 2026-11-30)
| Frente | Impacto | Medida |
|---|---|---|
| EP-23 (encerrado) | Base do worker | Nenhuma |
| EP-25.03 registro de artefatos | 31.04 depende dele; codigo no main (migracoes 025/026), historia ainda `planejada` | Usar a API atual; se o contrato mudar no aceite, ajustar 31.04 |
| EP-25.08/25.09 Docker | So para 31.10 (adiada) | Nenhuma no MVP |
| EP-27 e EP-28 (video) | Sem dependencia de codigo. `video_jobs` e copiado como padrao, nao compartilhado | Numero de migracao: a proxima e 029; quem fizer merge depois renumera |
| `package.json` | 31.01/31.02 movem `playwright-core` para `dependencies` | Mudanca de uma linha; conflito trivial |
| EP-17.05/17.06 auditoria e RBAC | Nao bloqueia o EP-31; bloqueia dado real de cliente no EP-32 | Planejar antes do 32.01 |

Nenhuma worktree aberta altera migracoes, engine host, aprovacoes, artefatos ou `package.json`.

## Testes
- Unitarios (node:test): contrato `browser-job@1`, transicoes de estado, politica de dominios, mascaramento de segredos.
- Integracao com Chrome real contra paginas locais de fixture (padrao do `motion-export-capture`): sucesso, timeout, cancelamento, interrupcao no meio, CAPTCHA simulado.
- Contrato MCP com os quatro motores (o mesmo roteiro de ferramentas).
- Nenhum teste automatizado contra portal governamental real.

## Riscos
| Risco | Medida |
|---|---|
| Pagina externa injeta instrucoes no agente | Conteudo da pagina e dado, nunca instrucao; acoes fora da politica bloqueadas no worker, nao no prompt |
| Credencial vazar para o LLM ou para log | Cofre fora do contexto; o agente referencia `secret:<nome>`; sanitizador nos eventos |
| Submissao repetida apos falha | `INTERRUPTED` sem retry; verificar estado antes de qualquer nova tentativa |
| Portais mudam o layout | Seletores por papel/acessibilidade; evidencias de falha; adaptador versionado (EP-32) |
| Termos de uso de portais | Preferir API oficial; sem contorno de CAPTCHA; volume humano |
