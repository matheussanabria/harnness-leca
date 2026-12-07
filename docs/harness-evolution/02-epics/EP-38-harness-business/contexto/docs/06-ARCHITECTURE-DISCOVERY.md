# 06 — Architecture Discovery

## 1. Objetivo

Descobrir a arquitetura real do Harness/Dai e determinar o menor conjunto de mudanças que permite adicionar Harness Business sem duplicação ou ruptura de padrões.

## 2. Inspeção obrigatória

### Repositório e engenharia
- estrutura de diretórios e workspaces;
- linguagens, frameworks e versões;
- convenções de nomenclatura;
- scripts de desenvolvimento/build/test/lint;
- padrões de configuração e secrets;
- CI/CD, ambientes e deploy.

### Frontend
- shell/layout e navegação;
- rotas e lazy loading;
- Design System e componentes reutilizáveis;
- mapa/geospatial UI existente, se houver;
- estado, cache, API clients e formulários;
- padrões de acessibilidade e responsividade.

### Backend e dados
- módulos e limites de domínio;
- API conventions e validação;
- persistência, ORM e migrations;
- filas/jobs/scheduler;
- armazenamento de arquivos;
- transações, idempotência e concorrência;
- auditoria e soft delete, se existentes.

### Harness Core e Dai
- runtime e lifecycle de agentes;
- definição e registro de tools;
- workflows e approvals;
- memória/context assembly;
- model routing;
- permissões e execução isolada;
- eventos e observabilidade.

### Segurança e SaaS
- autenticação, autorização e isolamento;
- segregação tenant/workspace em todas as queries;
- secrets e credenciais por tenant;
- rate limiting e quotas;
- proteção de dados e auditoria.

## 3. Método

1. Mapear evidências com caminhos/arquivos/classes/funções.
2. Executar testes e comandos existentes, sem modificar código.
3. Identificar padrões dominantes e exceções.
4. Criar matriz de reutilização.
5. Identificar gaps e riscos.
6. Propor 2–3 opções arquiteturais quando houver tradeoff relevante.
7. Recomendar uma opção e justificar.
8. Definir fases e backlog técnico.
9. Solicitar aprovação antes da implementação.

## 4. Arquitetura candidata — não aprovada

**Modular monolith** como hipótese inicial, com módulos de domínio e adaptadores de provedores. É preferível a microsserviços prematuros se a escala e os limites operacionais ainda não justificarem distribuição.

**PostgreSQL + PostGIS** é candidato para dados geoespaciais, mas deve ser comparado com o banco e a infraestrutura atuais. Não migrar banco por preferência tecnológica sem análise de custo e benefício.

## 5. Entregáveis

- `DISCOVERY-REPORT.md`: fatos observados e evidências.
- `ARCHITECTURE-PROPOSAL.md`: proposta, diagramas, módulos, fluxos e tradeoffs.
- `REUSE-MATRIX.md`: capacidades existentes e decisão de reutilização.
- `GAP-ANALYSIS.md`: gaps priorizados.
- `RISK-REGISTER.md`: riscos, probabilidade, impacto e mitigação.
- `IMPLEMENTATION-BACKLOG.md`: épicos, histórias, dependências e critérios de aceite.

## 6. Gate

Não iniciar implementação estrutural antes de:
- revisão dos fatos e evidências;
- aprovação da arquitetura;
- aprovação das escolhas de provedores críticas;
- validação dos riscos de segurança/licença;
- priorização do primeiro vertical slice.
