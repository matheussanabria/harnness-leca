# 03 — Capabilities and User Journeys

## 1. Jornada principal

`DISCOVER → RESOLVE → ENRICH → AUDIT → ANALYZE → QUALIFY → APPROVE → ENGAGE → CONVERT → LEARN`

### Discover
O usuário escolhe território, raio/polígono, categorias, subcategorias e filtros. O sistema cria um Scan Job assíncrono.

### Resolve
Resultados de diferentes provedores são normalizados, associados a estabelecimentos/organizações e avaliados para duplicidade. A resolução deve manter evidências e não fundir registros ambíguos silenciosamente.

### Enrich
O sistema busca informações empresariais e digitais complementares, respeitando permissões, licenças e limites de cada fonte.

### Audit
Sites e perfis públicos identificados são avaliados. Cada observação recebe fonte, data, método e confiança.

### Analyze
O sistema cruza segmento, território, catálogo de serviços, maturidade digital e evidências para gerar hipóteses de oportunidade.

### Qualify
Scoring configurável sugere prioridade e explica fatores positivos, negativos, ausentes e incertos.

### Approve
Pessoa autorizada revisa evidências, corrige dados e decide se o lead pode entrar no pipeline.

### Engage
O copiloto prepara diagnóstico, abordagem, perguntas e follow-up. O envio externo exige aprovação.

### Convert
CRM acompanha atividades, negociação, proposta, resultado e motivos de ganho/perda.

### Learn
Analytics avalia conversão, qualidade dos dados, performance por segmento, região, fonte e oferta.

## 2. Personas operacionais

- **Owner/Admin:** configura workspace, usuários, catálogo e políticas.
- **Market Researcher:** define áreas, segmentos e executa scans.
- **Analyst:** revisa dados, auditorias e oportunidades.
- **Sales Representative:** trabalha leads, contatos, atividades e deals.
- **Manager:** acompanha pipeline, métricas e desempenho.
- **SaaS Platform Admin:** administra tenants, planos e limites (fase futura).

## 3. Casos de uso

- Mapear todos os estabelecimentos encontrados por categoria em uma região.
- Comparar densidade de negócios por bairro ou área.
- Identificar empresas com site ausente, quebrado ou com problemas observáveis.
- Encontrar negócios com presença digital aparentemente incompleta.
- Priorizar empresas compatíveis com um serviço específico.
- Ver evidências que justificam uma recomendação.
- Converter oportunidade aprovada em lead.
- Gerar um diagnóstico e uma abordagem contextualizada.
- Registrar contato, resposta, reunião, proposta e desfecho.
- Reexecutar scan e comparar alterações ao longo do tempo.

## 4. Estados de execução do scanner

- `pending`
- `running`
- `completed`
- `partially_completed`
- `failed`
- `cancelled`

Cada execução deve preservar parâmetros, fontes, timestamps, duração, custos conhecidos, contagens, erros e resultados parciais.

## 5. Visões de interface

- Mapa: território, camadas, áreas e pins.
- Lista: filtros, ordenação, seleção em lote e status.
- Detalhe do estabelecimento: identidade, fontes, contatos públicos, presença digital e histórico.
- Visão de oportunidade: score, evidências, explicação e ações sugeridas.
- CRM: pipeline, lista, detalhe, atividades e timeline.
- Analytics: cobertura, qualidade, conversão, custos e tendências.
