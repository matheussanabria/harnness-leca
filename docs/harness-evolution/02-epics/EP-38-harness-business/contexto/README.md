# Harness Business — Context Package

**Versão:** 1.0  
**Status:** Discovery / pré-implementação  
**Objetivo:** fornecer contexto canônico para agentes humanos e de IA analisarem, projetarem e implementarem o módulo Harness Business.

## 1. Como usar este pacote

Leia nesta ordem:

1. `00-START-HERE.md`
2. `01-PRODUCT-VISION.md`
3. `02-PRODUCT-STRATEGY-AND-SCOPE.md`
4. `03-CAPABILITIES-AND-USER-JOURNEYS.md`
5. `04-DOMAIN-MODEL.md`
6. `05-HARNESS-AND-DAI-INTEGRATION.md`
7. `06-ARCHITECTURE-DISCOVERY.md`
8. `07-PROVIDER-RESEARCH.md`
9. `08-DATA-GOVERNANCE-SECURITY.md`
10. `09-AGENT-WORKFLOW-STRATEGY.md`
11. `10-UX-EXPERIENCE.md`
12. `11-ROADMAP-AND-DELIVERY.md`
13. `12-QUALITY-AND-ACCEPTANCE.md`
14. `execution/AGENT-EXECUTION-PROTOCOL.md`

Os ADRs registram decisões arquiteturais candidatas e questões que precisam ser validadas. Eles não substituem a análise do repositório.

## 2. Princípio central

Harness Business deve ser construído como uma capacidade nativa do ecossistema Harness, reutilizando Harness Core e Dai sempre que houver capacidades equivalentes. Não criar runtimes paralelos, sistemas de memória duplicados, orquestradores concorrentes ou abstrações sem necessidade comprovada.

## 3. Estado das decisões

- **Definido:** escolha expressa pelo responsável pelo produto.
- **Proposta:** direção recomendada, ainda sujeita a validação técnica.
- **Pendente:** precisa de evidência, pesquisa ou aprovação.
- **Não assumir:** informação que não pode ser tratada como verdadeira sem confirmação.

## 4. Entregáveis obrigatórios do discovery

O discovery deve produzir:
- `execution/DISCOVERY-REPORT.md`
- `execution/ARCHITECTURE-PROPOSAL.md`
- `execution/REUSE-MATRIX.md`
- `execution/GAP-ANALYSIS.md`
- `execution/RISK-REGISTER.md`
- `execution/IMPLEMENTATION-BACKLOG.md`
- ADRs atualizados com evidências, decisão e consequências.

**Gate:** nenhuma implementação estrutural deve começar antes da revisão e aprovação dos entregáveis.

## 5. Escopo do pacote

Este pacote contém contexto de produto, domínio, arquitetura, integrações, agentes, UX, governança, roadmap, critérios de qualidade e protocolo de execução. É um ponto de partida versionável; deve ser atualizado conforme o discovery revelar fatos do repositório e decisões forem aprovadas.
