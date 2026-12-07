# ADR-003 — Persistência e consulta geoespacial

- **Status:** Pendente de discovery
- **Candidato:** PostgreSQL + PostGIS.
- **Contexto:** produto precisa de raio, polígonos, interseção, proximidade e agrupamento espacial.
- **Alternativas:** extensão geoespacial do banco atual; serviço especializado; consultas externas.
- **Critérios:** compatibilidade com stack, índices, operações espaciais, custo operacional, backup, escala e experiência da equipe.
- **Regra:** não introduzir novo banco antes de provar que a solução atual não atende.
