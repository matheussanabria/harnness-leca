# Live Intelligence & Clipping: estratégia

- Tipo: documento de estratégia de produto (planejamento, em português)
- Origem: especificação executiva entregue pelo usuário em 2026-11-30
- Estado: Fase 0 (auditoria) concluída em 2026-11-30; roadmap revisado e aprovado pelo usuário no mesmo dia
- Auditoria: [auditoria-2026-11-30.md](auditoria-2026-11-30.md)

## 1. Visão

Transformar lives, vídeos e outros materiais audiovisuais em ativos de conteúdo reutilizáveis, por meio de análise inteligente, seleção de oportunidades, edição automatizada e acompanhamento de resultados. O diferencial não é cortar, e sim compreender o conteúdo e recomendar o que vale virar publicação.

Fluxo central: **conteúdo de origem, compreensão, oportunidades, seleção, produção, revisão, distribuição, análise de resultados.**

Direcionamento: primeiro compreender, depois identificar oportunidades, em seguida produzir e, por fim, distribuir e aprender com os resultados. Nada de editor mais complexo nem ferramentas de IA soltas, sem integração.

## 2. Decisões de produto

| Dimensão | Decisão |
|---|---|
| Público | Criadores e operações de afiliados |
| Origem do conteúdo | Própria e de terceiros autorizados |
| Operação | Pós-live primeiro; tempo real depois de validar o pós-live |
| Objetivos | Conversão, engajamento, alcance e conteúdo geral, configuráveis por projeto |
| Arquitetura | Módulo integrado ao Ateliê, reaproveitando o motor de vídeo do EP-27 |
| Processamento | Local por padrão; serviços externos só com consentimento explícito |
| Estratégia | Incremental |
| Revisão | Humana em todo ponto de decisão |
| Publicação | Só por integrações autorizadas, depois da produção validada; fora do MVP |

## 3. Decisões tomadas na Fase 0 (2026-11-30)

1. **Não duplicar:** os épicos EP-34 a EP-40 da especificação original foram substituídos pelo roadmap da seção 5. O MVP é o EP-28 ampliado.
2. **IA da sugestão:** em aberto. Três modos atrás da camada de motores existente (regras locais como padrão, Ollama local e motor externo só com consentimento, enviando só o texto). A escolha sai de um spike que mede os três na mesma live real.
3. **ADR-021 aceito** com o limite padrão de saída em 30 min. Índice, dossiês e mapa foram consolidados.
4. **Concat fora:** é um editor de timeline e não é necessário no MVP. Se um dia entrar, entra como programa externo que abre um projeto exportado, sem embutir código (AGPL-3.0).
5. **Organização documental:** segue o padrão do repositório (`docs/harness-evolution/`).
6. **Ordem do MVP revista (2026-11-30, depois do spike 28.10):** nenhum modo de sugestão pelo texto achou trechos virais numa live de gameplay real. A marcação manual (28.04) e o lote (28.05) vêm antes da sugestão (28.03); sinais de audiência ficam no EP-34.

## 4. Capacidades do módulo

| Capacidade | Responsabilidade | Onde fica |
|---|---|---|
| Ingestão | Arquivos, metadados, origem e autorização, sessões | EP-27.02/27.03, EP-28.02 e história nova de origem |
| Inteligência de conteúdo | Segmentação por assunto, evidências, resumos, busca | EP-28.03 ampliada (MVP) e épico de inteligência de conteúdo (a numerar) |
| Clipping | Sugestões com scores separados, marcação manual, lote | EP-28.03 a 28.05 |
| Produção | Destinos, legendas, enquadramento, identidade, variações | EP-27, EP-28.01, EP-28.06 e épico de produção multiplataforma (a numerar) |
| Distribuição e desempenho | Campanhas, status, links e métricas | Épico de campanhas e desempenho (a numerar); sinais de audiência para recortes no EP-34 |
| Tempo real | Captura e análise incremental | Épico futuro, depois do pós-live |

### Regras da inteligência
- Toda recomendação aponta para o trecho original: timestamps e palavras da transcrição.
- O sistema separa fato identificado, inferência do modelo, recomendação e o que precisa de confirmação humana.
- Os scores (retenção, clareza, engajamento, conversão, relevância) são independentes e configuráveis por projeto. Nunca são apresentados como previsão de viralização.
- Cada sugestão traz início e fim, transcrição, título, justificativa, scores, duração, evidências, limitações e estado de aprovação.

## 5. Roadmap revisado

| Ordem | Item | Conteúdo | Estado |
|---|---|---|---|
| 0 | Consolidação | ADR-021 aceito, índice e dossiês corrigidos | Feita em 2026-11-30 |
| 1 | Pré-requisitos do MVP | Medir uma live real de 1 h; persistir a fila de vídeo no SQLite (EP-17); spike de sugestão (regras, Ollama, motor externo) | A detalhar em histórias |
| 2 | EP-28 ampliado (MVP) | 28.03 com segmentação, evidências e scores; 28.04 marcação; 28.05 lote; história de origem e autorização; 28.06 enxuta (9:16); métrica de aproveitamento | A detalhar |
| 3 | Inteligência de conteúdo (a numerar) | Busca na gravação, resumos, classificação por objetivo, avaliação da qualidade da análise; atende também o EP-29 (atas) | A criar |
| 4 | Produção multiplataforma (a numerar) | Enquadramento automático e manual, identidade visual, vinhetas, variações de título e chamada, legenda horizontal | A criar |
| 5 | Campanhas e desempenho (a numerar) | Campanhas, calendário, status, links publicados, importação de métricas, comparação de versões | A criar |
| 6 | Tempo real | Captura contínua, transcrição e análise incremental, alertas, recuperação de sessão | Depois de validar o pós-live |

Os números EP-31 a EP-33 foram usados por outras frentes (browser runtime, accounting e agentes persistentes, em branches ainda sem merge em 2026-11-30). Os épicos acima recebem número só quando forem criados, a partir do próximo livre. O EP-34 (sinais de audiência para recortes) foi criado em 2026-11-30.

## 6. MVP

**Obrigatório:** importar uma live gravada, reaproveitar a transcrição, analisar assuntos e segmentos, sugerir cortes com justificativa e timestamps, permitir revisão e ajuste manual, gerar os cortes pelo EP-27, exportar ao menos 9:16, conferir o arquivo e registrar a aprovação.

**Fora do MVP:** tempo real, publicação automática, aprendizado com métricas, timeline própria, reconhecimento de eventos de jogos, campanhas autônomas, renderizador novo e substituição do EP-27.

**Marco de sucesso:** a pessoa importa uma live gravada; o Harness entende os assuntos, recomenda cortes contextualizados, permite a revisão e gera vídeos prontos para redes sociais.

## 7. Qualidade e métricas

Métrica prioritária: **taxa de aproveitamento = sugestões aprovadas ÷ sugestões revisadas**, por projeto e objetivo, sem conclusões com amostras pequenas. Também serão medidos: precisão da transcrição contra uma referência, ajuste manual por sugestão, tempo e custo por hora de conteúdo e taxa de aprovação da produção. Nenhuma meta numérica antes de existir uma linha de base.

## 8. Segurança e governança

Processamento local por padrão; consentimento explícito antes de enviar qualquer coisa para fora; registro de origem e autorização; respeito a direitos autorais e às regras das plataformas; segredos só no cofre existente e nunca em logs; controle de acesso por projeto; registro das aprovações (a identidade do ADR-013 ainda não existe); rastreabilidade das versões; publicação só com autorização; separação entre recomendação automática e decisão humana; política de retenção e exclusão de arquivos.

## 9. Regras para os agentes

- Seguir a rota de entrega ([rota-curta.md](../../../delivery/rota-curta.md)): rota declarada, história, BDD e protótipo aprovado antes de qualquer tela.
- Antes de criar uma história, conferir o índice de épicos e o mapa (`node tools/mapa.js find`). Não duplicar o que já existe.
- Preservar os contratos `video-edit@1`, `captions@1` e `video-index@1`; ampliar só com versionamento.
- Não inventar integrações, APIs nem custos de provedores; dependência nova só com justificativa.
- Trabalho mecânico ou amplo vai para subagentes Haiku ou Sonnet.
