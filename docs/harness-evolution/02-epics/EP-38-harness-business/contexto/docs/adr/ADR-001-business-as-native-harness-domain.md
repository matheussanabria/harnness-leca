# ADR-001 — Harness Business como domínio nativo

- **Status:** Proposta para validação no discovery
- **Contexto:** Harness Business precisa integrar scanner, inteligência e CRM ao ecossistema.
- **Decisão proposta:** implementar como domínio/capacidade nativa do Harness, reutilizando Harness Core e Dai.
- **Alternativas:** aplicação independente; serviço separado desde o início.
- **Consequências positivas:** experiência integrada, menor duplicação de runtime, memória, autenticação e UI.
- **Riscos:** acoplamento excessivo se os limites de domínio não forem claros.
- **Validação:** mapear arquitetura real, deploy, limites de módulos e contratos existentes.
