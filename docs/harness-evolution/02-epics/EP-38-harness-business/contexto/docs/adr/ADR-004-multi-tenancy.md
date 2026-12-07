# ADR-004 — Estratégia multi-tenant

- **Status:** Pendente de discovery
- **Definição de produto:** uso interno primeiro, SaaS futuro; isolamento precisa ser considerado desde o desenho.
- **Alternativas:** banco compartilhado com tenant_id; schema por tenant; banco por tenant; modelo híbrido.
- **Critérios:** risco de vazamento, custo, escala, operação, backup/restore, compliance e complexidade.
- **Gate:** threat model e validação de isolamento em API, jobs, cache, memória, arquivos e logs.
