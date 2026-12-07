# ADR-002 — Abstração e seleção de provedores

- **Status:** Pendente de pesquisa
- **Contexto:** descoberta e enriquecimento dependem de fontes externas com cobertura, preço e licenças diferentes.
- **Direção proposta:** encapsular provedores por adapters/contracts compatíveis com a arquitetura atual.
- **Seleção:** não escolher fornecedor principal antes de comparar cobertura Brasil, custo, campos, quotas, retenção, exportação, SLA e uso SaaS.
- **Consequências:** maior portabilidade e capacidade de fallback; custo de abstração e normalização.
- **Gate:** piloto comparativo com amostra real e revisão de termos comerciais.
