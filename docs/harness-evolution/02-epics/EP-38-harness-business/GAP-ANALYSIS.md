---
tags: [harness-evolution, business, discovery]
atualizado: 2026-12-07
---

# EP-38: lacunas (38.00, RF2)

| # | Lacuna | Prioridade | Tratamento |
|---|---|---|---|
| 1 | Provedor gratuito confiavel. O Overpass publico falhou em 2026-12-07 (502, timeout e paginas HTML de erro, nos tres servidores testados) | Alta | Failover implementado (38.05). Decisao pendente: Overture (arquivos locais) e/ou Geoapify (chave gratuita) como segunda fonte |
| 2 | Cobertura real no Brasil nao medida: a amostra de 38.01 nao rodou por causa da lacuna 1 | Alta | Repetir a amostra quando o Overpass voltar ou com a segunda fonte |
| 3 | O scan roda no processo do servidor: reiniciar interrompe | Media | `recoverInterrupted` marca como falho (`interrupted`); mover para o engine host se virar problema |
| 4 | Sem agendamento nem comparacao entre scans no tempo | Baixa | Fora do slice |
| 5 | Sem exportacao | Baixa | Proibida pela regra de uso interno da ODbL ate decisao da pessoa |
| 6 | Poligonos | Baixa | Fora do slice (ADR-028) |
| 7 | Retencao: o OSM nao define prazo; a rotina de expiracao existe (`expireRecords`) mas nao e chamada por agendador | Media | Chamar no boot ou por rotina quando um provedor com prazo for adotado |
| 8 | Aceite humano do prototipo e do piloto real | Alta | 38.07 e 38.09 dependem da pessoa |
