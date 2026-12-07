# 05 — Harness and Dai Integration Strategy

## 1. Objetivo

Harness Business deve ser um domínio/capacidade do Harness, não um segundo produto técnico isolado. A integração real depende do discovery do código.

## 2. Capacidades a localizar no repositório

Investigar existência, maturidade, contratos e exemplos de:
- autenticação e identidade;
- tenants, workspaces, RBAC e autorização;
- navegação, layout, roteamento e Design System;
- API client, tratamento de erros e padrões de estado;
- backend, módulos, persistência e migrations;
- eventos, filas, jobs e tarefas assíncronas;
- Agent Runtime, agentes, ferramentas e orquestração;
- workflows, aprovações e human-in-the-loop;
- memória, contexto de projeto e retrieval;
- model routing e gestão de credenciais;
- observabilidade, logs, tracing e métricas;
- notificações e integrações;
- testes, CI/CD, deploy e configuração.

## 3. Matriz de reutilização

Para cada capacidade, classificar:
- **Reuse:** já atende ao requisito.
- **Extend:** existe, mas precisa evoluir.
- **Integrate:** existe externamente e deve ser conectado.
- **Build:** não existe e há justificativa para construir.
- **Defer:** não é necessária agora.

Toda decisão `Build` deve explicar por que reutilizar ou estender não é adequado.

## 4. Regras de integração com Dai

- Usar contratos e runtime de agentes já existentes.
- Criar skills, tools e workflows de domínio Business conforme os padrões reais do Dai.
- Não duplicar memória global ou mecanismo de retrieval.
- Não criar um orquestrador concorrente ao existente.
- Não acoplar agentes diretamente a provedores se o padrão do projeto exigir tool/adapter.
- Separar instruções do agente, ferramentas determinísticas e políticas de autorização.
- Garantir que contexto recebido pelo agente esteja limitado ao tenant/workspace autorizado.
- Toda ferramenta com efeito externo deve declarar risco, permissões e exigência de aprovação.

## 5. Contexto por execução

Cada execução de agente deve receber somente o contexto necessário:
- tenant/workspace;
- usuário e permissões;
- objetivo e tarefa;
- entidades autorizadas;
- evidências e fontes disponíveis;
- catálogo de serviços e critérios;
- políticas e limites;
- ferramentas permitidas;
- formato esperado do resultado.

Não enviar dados de outros workspaces ou dados pessoais desnecessários.

## 6. Integrações como contratos

Provedores devem ficar atrás de interfaces/ports estáveis, se isso for compatível com a arquitetura existente. Domínio não deve depender diretamente de SDKs específicos. Adapter deve normalizar resultados, expor limites e preservar proveniência.
