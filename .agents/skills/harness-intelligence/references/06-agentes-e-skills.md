# 06 - Agentes e skills por fase

Agentes DAI (em `dai/.agents/`) sao papeis executados dentro dos motores ativos: Gemini, Codex, Claude e OpenCode. Usar um orquestrador principal na F0 e F1; consultar os demais apenas para analises especializadas e nao redundantes, para nao multiplicar a leitura do repositorio e o consumo de cota.

| Fase | Agentes DAI | Motor sugerido | Skills DAI |
|---|---|---|---|
| F0 | software-architect, ai-engineer | Gemini | project-onboarding-scanner, technical-debt, refactoring |
| F1 | software-architect, sdd-agent, security-engineer | Gemini; revisao com Claude | software-architecture, data-modeling, agent-security |
| F2, F3 | backend-engineer, software-developer | Codex | feature-implementation, llm-application-engineering |
| F4 | ai-engineer, devops-engineer | OpenCode e Codex | llm-application-engineering, docker |
| F5 | ai-engineer, backend-engineer | Codex | software-architecture |
| F6 | backend-engineer, devops-engineer | Codex | backend-resilience, observability |
| F7 | frontend-engineer, ux-ui-designer, qa-engineer | Gemini | test-planning, release-operations |
| Todas | refactor-clean-code, documentation-engineer, qa-engineer | conforme a tarefa | code-review-checklist, test-planning |

Escolha do modelo por tarefa: a coluna "Motor sugerido" indica o motor; o nivel de modelo (T0 script, T1 barato, T2 intermediario, T3 robusto) vem da matriz do Harness. Antes de delegar um passo rode `node tools/route.js "<tarefa>"` (fonte: `tools/lib/routing/routing-matrix.json`). Planejamento e arquitetura (F0, F1) ficam no T3; implementacao e correcoes (F2, F3, F5, F6) no T2; docs, diagramas e testes de contrato conhecido no T1; comandos e scripts no T0, sem modelo.

Orquestracao das fases: `.agents/00-sdlc-orchestrator-prompt.md` do DAI. Coordenacao entre motores: `tools/coordination.js` do Harness (`claim`, `start`, `complete`, `handoff`, `notify`).
