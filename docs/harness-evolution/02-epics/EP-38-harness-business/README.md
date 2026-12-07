---
id: EP-38
titulo: "Harness Business: motor de localizacao (scanner geografico de estabelecimentos)"
prioridade: P2
status: planejado
depende: [EP-17, EP-31]
tags: [harness-evolution, epico, business, geoespacial, scanner]
---

# EP-38: Harness Business, motor de localizacao

[Voltar ao indice](../../00-index.md)

## Objetivo
Dada uma area (ponto e raio) e um segmento, descobrir estabelecimentos por uma fonte aprovada, guardar cada achado com origem e data, revisar duplicidades e ver o resultado em mapa, lista e detalhe. Este epico entrega **somente o motor de localizacao**.

## Por que existe
O pacote de contexto [contexto/](contexto/README.md) (v1.0, recebido em 2026-12-06) descreve o Harness Business completo: scanner, inteligencia, auditoria digital, scoring, CRM e copiloto. A pessoa decidiu comecar so pelo motor de localizacao, como primeiro vertical slice.

## Decisoes da pessoa (2026-12-06)
| # | Decisao | Efeito |
|---|---|---|
| 1 | Manter autohospedado (sem SaaS) | Sem tenant, billing ou plano. Uma instalacao, um SQLite. Todo registro leva `workspace_id` para nao fechar a porta (ver [ADR-028](../../03-decisions/ADR-028-harness-business-self-hosted-location-engine.md)). |
| 2 | Terminar as frentes em andamento antes | Este epico fica **planejado**; so a 38.00 e a 38.01 (papel e pesquisa, sem codigo) podem andar antes de EP-35, EP-36 e EP-22 fecharem. |
| 3 | So o motor de localizacao agora | Enriquecimento, auditoria de sites, scoring, CRM e agentes ficam fora (secao abaixo). |

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [38.00](38.00-discovery-curto-e-decisoes-de-produto.md) | Discovery curto: matriz de reutilizacao, lacunas e decisoes de produto do piloto | P1 | |
| [38.01](38.01-pesquisa-e-amostra-de-provedores.md) | Pesquisa de provedores e amostra comparativa | P1 | |
| [38.02](38.02-contratos-do-motor.md) | Contratos `scan-job@1`, `place-record@1` e porta do provedor | P1 | 38.00 |
| [38.03](38.03-persistencia-sqlite-e-geo.md) | Persistencia em SQLite com proveniencia e consulta espacial | P1 | 38.02, EP-17 |
| [38.04](38.04-scan-assincrono.md) | Scan assincrono com estados, falha parcial, cancelamento e teto de custo | P1 | 38.03, EP-31.01 |
| [38.05](38.05-adaptador-do-primeiro-provedor.md) | Adaptador do primeiro provedor (piloto) | P1 | 38.01, 38.02 |
| [38.06](38.06-normalizacao-e-duplicidades.md) | Normalizacao e sugestao de duplicidades com evidencia | P1 | 38.03, 38.05 |
| [38.07](38.07-prototipo-mapa-lista-detalhe.md) | Prototipo navegavel: mapa, lista e detalhe | P1 | 38.00 |
| [38.08](38.08-ilha-do-scanner.md) | Ilha React do scanner (mapa, lista, detalhe, revisao) | P1 | 38.04, 38.06, 38.07 |
| [38.09](38.09-aceite-do-vertical-slice.md) | Aceite do vertical slice e decisao sobre a proxima fatia | P1 | 38.08 |

Ordem: 38.00 e 38.01 em paralelo, depois 38.02, 38.03, 38.05 e 38.07, depois 38.04 e 38.06, depois 38.08 e 38.09.

## Fora do epico (candidatos a epicos futuros, sem historias)
Enriquecimento por CNPJ, descoberta e auditoria de sites (exige protecao contra SSRF), scoring e oportunidades, leads e CRM, copiloto comercial e agentes (sobre o EP-33), analytics, polígonos, SaaS e billing. Cada um vira epico proprio depois do aceite da 38.09, com decisao da pessoa.

## Criterio de pronto do epico
A pessoa escolhe um ponto, um raio e um segmento, roda o scan, ve os resultados com origem e data em mapa e lista, resolve as duplicidades sugeridas e entende quando a cobertura foi parcial. Nenhuma chamada paga sem a sua confirmacao.

## Regras herdadas do pacote que valem aqui
- Evidencia e proveniencia em todo campo vindo de fora; ausencia de dado e "desconhecido", nunca "falso".
- Resultado de busca de lugares nao e censo: a tela avisa cobertura parcial.
- Conteudo externo e dado nao confiavel, nunca instrucao.
- Nenhum contato ou acao externa sem aprovacao humana (ADR-006 do pacote).
- Nao copiar conteudo de provedor alem do que a licenca permite; retencao por fonte.

## Riscos
- **Licenca e retencao:** o provedor escolhido pode proibir guardar campos; mitigar na 38.01 antes do adaptador.
- **Custo:** cada scan chama API paga; teto por scan e confirmacao na 38.04.
- **Geo no SQLite:** sem PostGIS; raio e retangulo resolvem o piloto, poligono fica fora (ADR-028).
- **Tamanho dos arquivos:** respeitar 300 linhas; mapa e lista em componentes separados.
- **Privacidade:** nome e telefone de empresario individual sao dado pessoal; guardar o minimo e registrar origem.
