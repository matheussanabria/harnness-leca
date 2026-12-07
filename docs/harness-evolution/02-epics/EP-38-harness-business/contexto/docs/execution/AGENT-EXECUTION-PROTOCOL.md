# Agent Execution Protocol

## Papel do agente líder

Atuar como Tech Lead / Architecture Orchestrator do Harness Business. Coordenar especialistas, manter uma fonte única de verdade e impedir que análises paralelas gerem decisões contraditórias.

## Etapa 1 — Contextualização
- Ler todo o pacote.
- Identificar decisões definidas, propostas e pendentes.
- Confirmar repositório, branch, permissões e limites de atuação.
- Não alterar código.

## Etapa 2 — Delegação de discovery
Delegar análises independentes:
- Frontend Architect: shell, navegação, DS, mapas, estado e padrões.
- Backend Architect: módulos, APIs, persistência, jobs e contratos.
- Dai Specialist: runtime, skills, tools, workflows, memória e model routing.
- Data Architect: modelo de dados, geoespacial, proveniência e multi-tenancy.
- Provider Researcher: pesquisa documentada de fornecedores.
- Security/Privacy Analyst: LGPD, SSRF, tenant isolation, prompt injection e licenças.
- Product/UX Analyst: jornadas, capacidades, priorização e UX.
- QA Engineer: estratégia de testes, riscos e critérios de aceite.

Os papéis podem ser agentes existentes ou tarefas atribuídas a um mesmo agente. Não criar novos agentes no sistema sem necessidade.

## Etapa 3 — Evidências
Toda afirmação sobre o código deve incluir caminho e símbolo relevante. Toda afirmação sobre fornecedor deve incluir fonte oficial, data de consulta e ressalvas. Marcar explicitamente o que não foi possível confirmar.

## Etapa 4 — Consolidação
Produzir os seis entregáveis definidos em `06-ARCHITECTURE-DISCOVERY.md`. Resolver divergências com evidências; não escolher por votação ou preferência pessoal.

## Etapa 5 — Proposta
Apresentar:
- arquitetura recomendada;
- alternativas consideradas;
- matriz de reutilização;
- riscos e mitigação;
- decisões pendentes;
- vertical slice sugerido;
- backlog priorizado;
- estimativa relativa e dependências.

## Etapa 6 — Gate de aprovação
Parar. Não implementar até receber aprovação explícita do responsável pelo produto.

## Regras de execução
- Não inventar APIs, endpoints, tabelas ou módulos.
- Não criar runtime ou memória paralela.
- Não introduzir dependência sem justificar.
- Não executar migrações destrutivas.
- Não fazer chamadas pagas em volume sem autorização.
- Não coletar ou exportar dados em desacordo com licenças.
- Não enviar comunicação externa.
- Não colocar segredos em arquivos, prompts ou logs.
- Preservar mudanças preexistentes no repositório.
