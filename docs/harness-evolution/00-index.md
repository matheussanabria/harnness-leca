---
tags: [harness-evolution, indice, programa]
atualizado: 2026-10-21
---

# Harness: índice mestre de implementação

Documento mestre do programa de evolução. Cada entrega aceita tem um documento próprio em `02-epics/`, para que um agente receba só a história que vai implementar e as dependências dela.

> Snapshot verificado em 2026-11-23, total revisto em 2026-12-02 com EP-35 (5), EP-36 (7, com a 36.07 em 2026-12-05) e EP-30 (13), e em 2026-12-03 com EP-33 (de 7 para 18), e em 2026-12-06 com EP-38 (10): 170/296 entregas concluídas (EP-25 planejado em 2026-11-23, 13 entregas novas; EP-28 planejado em 2026-11-28 com 6 entregas e ampliado em 2026-11-30 para 10 (para 11 com a 28.11 e para 12 com a 28.12), 25.01 implementada aguardando aceite) (EP-24 aceito em 2026-11-21; 17.01 e 23.01 a 23.04 aceitas em 2026-11-22; 17.02 e 23.05 a 23.07 aceitas em 2026-11-23, com as conferências manuais como pendências nas histórias; EP-23 encerrado). Estão planejadas as 11 restantes do EP-17, a 20.01 do EP-20, as 11 restantes do EP-21 (a 21.03 já implementada) e as 6 do EP-22. Para evitar divergência entre agentes, este arquivo define o backlog, [progress.md](05-progress/progress.md) define o status aceito e [multi-agent-sync.md](05-progress/multi-agent-sync.md) registra a coordenação das frentes.

> Revisão de 2026-10-24: "concluído" significa contrato aceito (API, módulo e testes). Vários épicos têm entregas sem tela ou sem fiação no cliente; o detalhe verificado está em [epic-gaps](05-progress/epic-gaps.md). Os épicos abaixo marcados com "UI pendente" não devem ser tratados como utilizáveis pelo usuário.

## Como usar

1. Confirme a próxima entrega em [Trabalho disponível agora](#trabalho-disponível-agora).
2. Abra o README do épico e o documento da história.
3. Leia só as dependências listadas na seção Identificação.
4. Implemente seguindo o [contrato de história](_templates/story-template.md).
5. Registre as evidências na história e atualize [05-progress](05-progress/progress.md).
6. Antes de editar, confira a frente e os arquivos sob coordenação em [multi-agent-sync](05-progress/multi-agent-sync.md).

Uma caixa só pode ser marcada com aceite e evidência registrados na história. Código existente ou parcialmente implementado não conta, por si só, como história concluída. O status oficial fica em `05-progress/progress.md`.

## 1. Épicos

| ID | Épico | Prioridade | Situação atual | Entregas aceitas |
|---|---|---|---|---|
| [EP-00](02-epics/EP-00-auditoria/README.md) | Auditoria e arquitetura existente | P0 | Concluído | 4/4 |
| [EP-01](02-epics/EP-01-window-manager/README.md) | Window Manager híbrido | P0 | Concluído (contrato); UI pendente em 01.07 a 01.10 e na troca de conteúdo pela barra de tarefas | 10/10 |
| [EP-02](02-epics/EP-02-chat/README.md) | Chat universal e conversas | P0 | Concluído | 8/8 |
| [EP-03](02-epics/EP-03-escritorio/README.md) | Escritório 2.5D/3D | P1 | Concluído (contrato); 03.04 ainda em andamento e foco de tela do 2.5D não renderiza | 9/9 |
| [EP-04](02-epics/EP-04-projetos-workspaces/README.md) | Projetos e workspaces | P1 | Concluído (contrato); UI pendente: layouts, templates, restauração e bloqueio de pendências sem consumidor | 5/5 |
| [EP-05](02-epics/EP-05-scrum/README.md) | Scrum & Sprints | P1 | Concluído | 7/7 |
| [EP-06](02-epics/EP-06-studio/README.md) | Studio, código e preview | P1 | Concluído | 5/5 |
| [EP-07](02-epics/EP-07-artefatos/README.md) | Artefatos e documentação | P1 | Concluído | 5/5 |
| [EP-08](02-epics/EP-08-agentes/README.md) | Agentes, skills e workflows | P1 | Concluído | 8/8 |
| [EP-09](02-epics/EP-09-observabilidade/README.md) | Central de sessões, observabilidade e orquestração | P1 | Concluído; descoberta, event log SSE, Central, ações e fila de atenção | 6/6 |
| [EP-10](02-epics/EP-10-deploy/README.md) | Datacenter e deploys | P2 | Concluído; 10.01 a 10.05 aceitas; frente opencode/deploy | 5/5 |
| [EP-11](02-epics/EP-11-auditoria-qualidade/README.md) | Auditoria, testes e Design System | P2 | Concluído; 11.01 a 11.05 aceitas; frente opencode/qualidade | 5/5 |
| [EP-12](02-epics/EP-12-prototype-engine/README.md) | Prototype Engine & Design System Multiframework | P1 | Concluído (contrato); piloto `dis-modular` só em `.trash`, Studio e `proto.json` sem rota | 32/32 |
| [EP-13](02-epics/EP-13-memoria-agentes/README.md) | Memória e conhecimento dos agentes | P1 | Concluído; memória declarativa, índice gerado, 2 fases e faxina | 9/9 |
| [EP-14](02-epics/EP-14-estado-das-telas/README.md) | Estado das telas persistido no servidor | P1 | Concluído; endpoints de estado/histórico das 13 telas, concorrência e migração | 12/12 |
| [EP-17](02-epics/EP-17-sqlite-persistencia/README.md) | SQLite como sistema de registro, com RBAC e trilha de auditoria | P0 | Em andamento; 17.01 e 17.02 aceitas (ADR-012, ADR-013); a perda de contexto no F5 está corrigida | 2/13 |
| [EP-19](02-epics/EP-19-canvas/README.md) | Canvas: whiteboard and mind maps (ADR-011; renumbered from 16.01-16.05) | P1 | Concluído; 19.01 a 19.09 (inclui o canvas no Design e o chat que cria mapas e diagramas) | 9/9 |
| [EP-20](02-epics/EP-20-responsividade-mobile/README.md) | Responsividade e edição móvel | P1 | Planejado; primeiro recorte permite editar código-fonte pelo celular | 0/1 |
| [EP-21](02-epics/EP-21-diagramas-estruturados/README.md) | Diagramas estruturados: Mermaid nativo, Flow (React Flow), ELK e modelos de IA | P1 | Em andamento; 21.01 e 21.02 concluidas, 21.03 a 21.14 planejadas | 2/14 |
| [EP-22](02-epics/EP-22-navegacao-projetos/README.md) | Navegação de projetos: seletor pesquisável, aba Projetos, categorias e tags | P1 | Planejado; protótipo e spec prontos, histórias 22.01 a 22.06 detalhadas | 0/6 |
| [EP-23](02-epics/EP-23-host-execucao-persistente/README.md) | Host de execução persistente: motores em processo separado, diário em SQLite, retomar e seletor de host | P0 | Encerrado; 23.01 a 23.07 aceitas | 7/7 |
| [EP-24](02-epics/EP-24-motion-design/README.md) | Motion design no Atelier: timeline declarativa, player, tools do agente e exportação de vídeo (ADR-018) | P1 | Concluído; 24.01 a 24.06 aceitas em 2026-11-21 (inclui a correção do portão HTTP para PUT/DELETE de motion e do cabeçalho do Atelier) | 6/6 |
| [EP-25](02-epics/EP-25-escopos-artefatos-distribuicao/README.md) | Escopos de funcionalidade, posse de artefatos e distribuição aberta: uso sem projeto, mover e copiar artefatos, Docker e abertura do repositório (ADR-019, ADR-020) | P0 | Planejado; histórias 25.01 a 25.09 detalhadas, 25.01 implementada aguardando aceite | 0/13 |
| [EP-27](02-epics/EP-27-edicao-video-gravado/README.md) | Edição de vídeo gravado: transcrição, cortes, legendas e composição (ADR-021 aceito em 2026-11-30) | P1 | Implementado e aguardando aceite: 27.00 a 27.09 e 27.11 no main; 27.10 não iniciada; 27.09 sem fiação no chat do app (auditoria de 2026-11-30) | 0/12 |
| [EP-28](02-epics/EP-28-recortes-de-videos-longos/README.md) | Recortes de vídeos longos e lives para Reels, TikTok, Shorts e YouTube | P1 | Em andamento: 28.01 e 28.02 implementadas aguardando aceite; 28.03 a 28.06 planejadas. É o MVP do Live Intelligence ([estratégia](01-architecture/live-intelligence/README.md)) | 1/12 |
| [EP-29](02-epics/EP-29-atas-de-reuniao/README.md) | Atas de reunião: transcrição de áudio e vídeo e geração de ata (backlog, sem histórias detalhadas) | P2 | Backlog; depende do EP-27 | 0/0 |
| [EP-30](02-epics/EP-30-criacao-de-videos-do-zero/README.md) | Criação de vídeos do zero: animação de conteúdo no estilo dos reels de referência | P1 | Planejado em 2026-12-02; histórias 30.01 a 30.13; marco 1 (primeiro vídeo, mudo) em 30.06 e marco 2 (com som) em 30.09 | 8/13 |
| [EP-31](02-epics/EP-31-browser-runtime/README.md) | Browser Runtime: automação de navegador em segundo plano para agentes, via MCP, com fila, evidências e aprovação (ADR-022 aceito) | P1 | Planejado em 2026-11-30; piloto local, 31.10 (VPS) adiada; 31.00 aceita; 31.01, 31.02 e 31.05 aceitas em 2026-12-01; 31.06 aceita em 2026-12-02 | 4/11 |
| [EP-32](02-epics/EP-32-accounting-intelligence/README.md) | Accounting Intelligence: primeiro produto sobre o Browser Runtime (clientes, adaptadores, workflow contábil de consulta) | P2 | Backlog; 32.00 (levantamento com a contadora) pode começar antes | 0/5 |
| [EP-33](02-epics/EP-33-agentes-persistentes/README.md) | Agentes persistentes: memória em camadas, autonomia controlada por ação, workflows e navegador próprios (ADR-025 e ADR-026 aprovados) | P2 | Escopo completo escolhido em 2026-12-03; plano e protótipo aguardando validação | 0/18 |
| [EP-34](02-epics/EP-34-sinais-de-audiencia/README.md) | Sinais de audiência para escolher recortes de lives (backlog, sem histórias detalhadas) | P2 | Backlog; depois do MVP do EP-28 | 0/0 |
| [EP-35](02-epics/EP-35-qualidade-dos-recortes/README.md) | Qualidade dos recortes: cortes em série, por entidade, início com premissa, título gancho e ajuste da pessoa como sinal (critérios aceitos em 2026-12-02, vindos da revisão da 28.12) | P1 | Planejado; depende do EP-28 | 0/5 |
| [EP-36](02-epics/EP-36-governanca-repositorio/README.md) | Governança e rastreabilidade do repositório Harness: Scrum espelha o índice, catálogo único de regras, contrato de camadas, rastreio, mapa em camadas e gate (planejado em 2026-12-02) | P0 | Em andamento; 36.01 concluída em 2026-12-02 | 1/7 |
| [EP-37](02-epics/EP-37-editor-de-recorte-no-card/README.md) | Editor de recorte no card: passos de 5 s e 10 s, player, faixas e transcricao no card, enquadramento por destino, varios destinos e controle pelas faixas (retorno da pessoa em 2026-12-02) | P1 | Planejado; depende do EP-27 e do EP-28 | 0/4 |
| [EP-38](02-epics/EP-38-harness-business/README.md) | Harness Business, motor de localizacao: scanner geografico de estabelecimentos autohospedado, com proveniencia, revisao de duplicidades e mapa (ADR-028; pacote de contexto de 2026-12-06) | P2 | Planejado; entra depois de EP-35, EP-36 e EP-22; so 38.00 e 38.01 podem andar antes | 0/10 |

## 2. Dependências

A ordem sugerida está em [dependency-map](01-architecture/dependency-map.md). Ela não obriga a executar todos os épicos em sequência.

```mermaid
flowchart TD
    EP00["EP-00 Auditoria"] --> EP01["EP-01 Window Manager"]
    EP00 --> EP02["EP-02 Chat Universal"]
    EP01 --> EP02
    EP01 --> MOD["EP-03 a EP-08 Experiências e módulos"]
    EP02 --> MOD
    MOD --> OPS["EP-09 a EP-12 Operação, qualidade e protótipos"]
```

## 3. Backlog (170/296)

Títulos ainda não detalhados de EP-02 a EP-11 permanecem provisórios até a criação e o aceite do documento da história. EP-12 detalha as 32 histórias do motor multiframework. `HAR-xxx` indica o item equivalente do [backlog da Fase 0](08-prioritized-backlog.md).

### EP-00 Auditoria e arquitetura (4/4)
- [x] [00.01](02-epics/EP-00-auditoria/00.01-inventario.md) Inventário de componentes, rotas e serviços (HAR-001)
- [x] [00.02](02-epics/EP-00-auditoria/00.02-mapa-paineis.md) Mapeamento dos painéis existentes
- [x] [00.03](02-epics/EP-00-auditoria/00.03-contratos-permissoes.md) Contratos compartilhados e permissões (HAR-002)
- [x] [00.04](02-epics/EP-00-auditoria/00.04-baseline-testes.md) Baseline de testes e regressão visual (HAR-018)

### EP-01 Window Manager (10/10)
- [x] [01.01](02-epics/EP-01-window-manager/01.01-registro-modulos.md) Registro de módulos e janelas
- [x] [01.02](02-epics/EP-01-window-manager/01.02-adaptador-estacoes.md) Adaptador das estações existentes
- [x] [01.03](02-epics/EP-01-window-manager/01.03-foco-camadas-camera.md) Foco, camadas e integração com câmera
- [x] [01.04](02-epics/EP-01-window-manager/01.04-minimizar-restaurar.md) Minimizar, restaurar e fechar (HAR-005)
- [x] [01.05](02-epics/EP-01-window-manager/01.05-barra-tarefas.md) Barra de tarefas
- [x] [01.06](02-epics/EP-01-window-manager/01.06-mover-redimensionar.md) Mover, redimensionar e maximizar
- [x] [01.07](02-epics/EP-01-window-manager/01.07-docking-abas.md) Docking, abas e divisão de tela
- [x] [01.08](02-epics/EP-01-window-manager/01.08-persistencia.md) Persistência e restauração
- [x] [01.09](02-epics/EP-01-window-manager/01.09-layouts-responsivos.md) Layouts responsivos
- [x] [01.10](02-epics/EP-01-window-manager/01.10-workspaces-nomeados.md) Workspaces nomeados

### EP-02 Chat e conversas (8/8)
- [x] [02.01](02-epics/EP-02-chat/02.01-inventario-chat.md) Inventário da lógica de chat duplicada
- [x] [02.02](02-epics/EP-02-chat/02.02-modelo-mensagens.md) Modelo separado de mensagens, sessões e execuções (HAR-003)
- [x] [02.03](02-epics/EP-02-chat/02.03-apresentacao-compacta.md) Apresentação compacta
- [x] [02.04](02-epics/EP-02-chat/02.04-apresentacao-lateral.md) Apresentação lateral
- [x] [02.05](02-epics/EP-02-chat/02.05-apresentacao-completa.md) Apresentação completa
- [x] [02.06](02-epics/EP-02-chat/02.06-historico-continuidade.md) Histórico por motor e continuidade de conversa
- [x] [02.07](02-epics/EP-02-chat/02.07-rolagem-ancorada.md) Rolagem ancorada na última mensagem
- [x] [02.08](02-epics/EP-02-chat/02.08-sincronizacao-estados.md) Sincronização com estados reais de execução e hardening

### EP-03 Escritório 2.5D/3D (9/9)
- [x] [03.01](02-epics/EP-03-escritorio/03.01-catalogo-objetos.md) Catálogo canônico de objetos interativos
- [x] [03.02](02-epics/EP-03-escritorio/03.02-contrato-acoes.md) Contrato padrão de ações dos objetos
- [x] [03.03](02-epics/EP-03-escritorio/03.03-estacoes-janelas.md) Estações abrindo janelas pelo Window Manager
- [x] [03.04](02-epics/EP-03-escritorio/03.04-presets-teloes.md) Presets dos telões
- [x] [03.05](02-epics/EP-03-escritorio/03.05-estado-real-agentes.md) Estado real dos agentes na cena
- [x] [03.06](02-epics/EP-03-escritorio/03.06-iluminacao-funcional.md) Iluminação funcional
- [x] [03.07](02-epics/EP-03-escritorio/03.07-alternancia-3d-diorama-25d.md) Alternância 3D, diorama e 2.5D sem perda de contexto
- [x] [03.08](02-epics/EP-03-escritorio/03.08-paridade-modo-25d.md) Paridade do modo 2.5D
- [x] [03.09](02-epics/EP-03-escritorio/03.09-desempenho-acessibilidade-cena.md) Desempenho e acessibilidade da cena

### EP-04 Projetos e workspaces (5/5)
- [x] [04.01](02-epics/EP-04-projetos-workspaces/04.01-selecao-projeto-centralizada.md) Seleção de projeto centralizada
- [x] [04.02](02-epics/EP-04-projetos-workspaces/04.02-layouts-nomeados.md) Layouts nomeados
- [x] [04.03](02-epics/EP-04-projetos-workspaces/04.03-persistencia-contexto-workspace.md) Persistência de janelas, filtros e recursos selecionados
- [x] [04.04](02-epics/EP-04-projetos-workspaces/04.04-templates-workspace.md) Templates: Desenvolvimento, Planejamento, Qualidade e Operações
- [x] [04.05](02-epics/EP-04-projetos-workspaces/04.05-protecao-alteracoes-nao-salvas.md) Proteção de alterações não salvas na troca de workspace

### EP-05 Scrum & Sprints (7/7)
- [x] [05.01](02-epics/EP-05-scrum/05.01-migracao-compativel-status.md) Migração compatível de status (HAR-008)
- [x] [05.02](02-epics/EP-05-scrum/05.02-doze-raias-configuraveis.md) Doze raias configuráveis (HAR-009)
- [x] [05.03](02-epics/EP-05-scrum/05.03-reordenacao-horizontal.md) Reordenação horizontal persistida por projeto (HAR-010)
- [x] [05.04](02-epics/EP-05-scrum/05.04-movimentacao-transicoes.md) Movimentação de histórias e transições (HAR-011)
- [x] [05.05](02-epics/EP-05-scrum/05.05-impedimentos-filtros-metricas.md) Impedimentos, filtros e métricas
- [x] [05.06](02-epics/EP-05-scrum/05.06-projecao-kanban-telao.md) Projeção do Kanban no telão
- [x] [05.07](02-epics/EP-05-scrum/05.07-integracao-jira.md) Integração com o Jira: leitura viva, consulta local e panorama (opencode/jira)

### EP-06 Studio, código e preview (5/5)
- [x] [06.01](02-epics/EP-06-studio/06.01-layout-responsivo.md) Layout responsivo e redimensionamento (HAR-006)
- [x] [06.02](02-epics/EP-06-studio/06.02-chat-compartilhado.md) Chat compartilhado no Studio
- [x] [06.03](02-epics/EP-06-studio/06.03-visualizacoes-codigo-design-preview.md) Visualizações Código, Design e Preview
- [x] [06.04](02-epics/EP-06-studio/06.04-preservacao-alteracoes-selecao.md) Preservação de alterações e seleção contextual
- [x] [06.05](02-epics/EP-06-studio/06.05-mapeamento-elementos-visuais.md) Mapeamento de elementos visuais para arquivos e componentes

### EP-07 Artefatos e documentação (5/5)
- [x] [07.01](02-epics/EP-07-artefatos/07.01-inventario-artefatos.md) Inventário de artefatos por projeto
- [x] [07.02](02-epics/EP-07-artefatos/07.02-importacao-arquivos-pastas.md) Importação de arquivos e pastas
- [x] [07.03](02-epics/EP-07-artefatos/07.03-metadados-origem-controle-acesso.md) Metadados de origem e controle de acesso
- [x] [07.04](02-epics/EP-07-artefatos/07.04-previews-seguros.md) Previews seguros
- [x] [07.05](02-epics/EP-07-artefatos/07.05-relacionamentos-mapa-camadas.md) Relacionamentos e Mapa em Camadas (HAR-012, HAR-013)

### EP-08 Agentes, skills e workflows (8/8)
- [x] [08.01](02-epics/EP-08-agentes/08.01-catalogo-capacidades.md) Catálogo padronizado de capacidades
- [x] [08.02](02-epics/EP-08-agentes/08.02-agentes-por-etapa-sdlc.md) Agentes associados às etapas do SDLC
- [x] [08.03](02-epics/EP-08-agentes/08.03-skills-projeto-raia.md) Vínculo de skills por projeto e raia (HAR-016)
- [x] [08.04](02-epics/EP-08-agentes/08.04-execucao-workflows.md) Execução de workflows
- [x] [08.05](02-epics/EP-08-agentes/08.05-rotinas-aprovacao-historico.md) Rotinas com aprovação e histórico (HAR-017)
- [x] [08.06](02-epics/EP-08-agentes/08.06-ui-workflows.md) Workflows UI: catalog, plan and runs
- [x] [08.07](02-epics/EP-08-agentes/08.07-gestao-global-workflows-e-rotas.md) Gestão global de workflows e roteamento canônico
- [x] [08.08](02-epics/EP-08-agentes/08.08-renderizacao-diagramas-mermaid-workflows.md) Renderização de diagramas Mermaid nos workflows

### EP-09 Central de sessões, observabilidade e orquestração (6/6)
- [x] [09.01](02-epics/EP-09-observabilidade/09.01-descoberta-registro-canonico.md) Descoberta e registro canônico de sessões (implementada)
- [x] [09.02](02-epics/EP-09-observabilidade/09.02-event-log-sse.md) Event log persistente, projeções e recuperação SSE
- [x] [09.03](02-epics/EP-09-observabilidade/09.03-central-lista-kanban.md) Central pesquisável em lista e Kanban (implementada)
- [x] [09.04](02-epics/EP-09-observabilidade/09.04-navegacao-retomada.md) Navegação, retomada e integração com Chat/Escritório (implementada)
- [x] [09.05](02-epics/EP-09-observabilidade/09.05-atencao-aprovacoes.md) Atenção necessária, notificações e fila de aprovações (implementada)
- [x] [09.06](02-epics/EP-09-observabilidade/09.06-monitor-motores-atividade.md) Monitor de motores e estados de atividade (implementada)

### EP-10 Deploy e Datacenter (5/5)
- [x] [10.01](02-epics/EP-10-deploy/10.01-integracao-pipelines.md) Integração de pipelines
- [x] [10.02](02-epics/EP-10-deploy/10.02-ambientes-indicadores-saude.md) Ambientes e indicadores de saúde
- [x] [10.03](02-epics/EP-10-deploy/10.03-historico-logs-deploy.md) Histórico e logs de deploy
- [x] [10.04](02-epics/EP-10-deploy/10.04-acoes-autorizadas-confirmacao.md) Ações de deploy autorizadas com confirmação
- [x] [10.05](02-epics/EP-10-deploy/10.05-paridade-painel-escritorio.md) Paridade entre painel tradicional e escritório

### EP-11 Auditoria e qualidade (5/5)
- [x] 11.01 Matriz de auditoria com evidências (HAR-015)
- [x] 11.02 Testes gerados, executados e aprovados como estados distintos
- [x] 11.03 Integração do Quadro de Componentes (HAR-014)
- [x] [11.04](02-epics/EP-11-auditoria-qualidade/11.04-design-system-inconsistencias.md) Design System e inconsistências visuais (HAR-002, HAR-019)
- [x] [11.05](02-epics/EP-11-auditoria-qualidade/11.05-regressao-automatizada.md) Regressão automatizada (HAR-018)

### EP-12 Prototype Engine & Design System Multiframework (32/32) [Concluído - Marco M3 Homologado]
- [x] [12.01](02-epics/EP-12-prototype-engine/stories/12.01-auditar-htmls-mcp.md) Auditar HTMLs monolíticos, MCP e snapshots
- [x] [12.02](02-epics/EP-12-prototype-engine/stories/12.02-auditar-atelie-inspetor.md) Auditar Ateliê, importador, renderer e inspetor
- [x] [12.03](02-epics/EP-12-prototype-engine/stories/12.03-contratos-reutilizaveis.md) Identificar contratos e funcionalidades reutilizáveis
- [x] [12.04](02-epics/EP-12-prototype-engine/stories/12.04-baseline-visual-funcional.md) Registrar baseline visual e funcional
- [x] [12.05](02-epics/EP-12-prototype-engine/stories/12.05-manifesto-identidade-componentes.md) Manifesto de identidade e contrato de componentes
- [x] [12.06](02-epics/EP-12-prototype-engine/stories/12.06-extracao-componentes-ds.md) Extração automatizada de componentes do Design System
- [x] [12.07](02-epics/EP-12-prototype-engine/stories/12.07-registro-frameworks-dependencias.md) Registro centralizado e persistente do Design System
- [x] [12.08](02-epics/EP-12-prototype-engine/stories/12.08-api-consulta-compartilhada.md) API REST compartilhada para consulta de componentes
- [x] [12.09](02-epics/EP-12-prototype-engine/stories/12.09-isolar-tokens-css.md) Isolamento de tokens e variáveis CSS do Design System
- [x] [12.10](02-epics/EP-12-prototype-engine/stories/12.10-boilerplates-vanilla-componentes.md) Boilerplates modulares Vanilla dos componentes
- [x] [12.11](02-epics/EP-12-prototype-engine/stories/12.11-harness-renderizacao-isolada.md) Sandbox isolada para preview de componentes
- [x] [12.12](02-epics/EP-12-prototype-engine/stories/12.12-validacao-suite-componentes.md) Homologação formal do Marco M1 (Extração Confiável)
- [x] [12.13](02-epics/EP-12-prototype-engine/stories/12.13-schema-semantico-proto-json.md) Schema JSON formal v2.0.0 do Prototype Engine
- [x] [12.14](02-epics/EP-12-prototype-engine/stories/12.14-slots-eventos-bindings-navegacao.md) Manipulação de nós, slots nomeados e navegação declarativa
- [x] [12.15](02-epics/EP-12-prototype-engine/stories/12.15-schema-estado-mocks-dados.md) Schema de estado reativo e mocks de dados clínicos
- [x] [12.16](02-epics/EP-12-prototype-engine/stories/12.16-validador-schema-testes.md) Validador estrito de integridade referencial do schema v2
- [x] [12.17](02-epics/EP-12-prototype-engine/stories/12.17-parsing-semantico-legado.md) Pipeline de parsing semântico do DOM legado
- [x] [12.18](02-epics/EP-12-prototype-engine/stories/12.18-decompositor-telas.md) Decompositor de telas e injeção de nós canônicos data-node-id
- [x] [12.19](02-epics/EP-12-prototype-engine/stories/12.19-gerador-manifesto-proto-json.md) Orquestrador de reconstrução de protótipo estruturado
- [x] [12.20](02-epics/EP-12-prototype-engine/stories/12.20-reconstrucao-prototipo-dis.md) Reconstrução desacoplada do protótipo clínico DIS (dis-modular)
- [x] [12.21](02-epics/EP-12-prototype-engine/stories/12.21-engine-renderizacao-sandbox.md) Engine de renderização em sandbox iframe com CSP e nonces
- [x] [12.22](02-epics/EP-12-prototype-engine/stories/12.22-ponte-comunicacao-bidirecional.md) Ponte client-side tipada postMessage (data-node-id e data-pid)
- [x] [12.23](02-epics/EP-12-prototype-engine/stories/12.23-inspetor-arvore-selecao-bidirecional.md) Inspetor de árvore de camadas com seleção bidirecional tela <-> árvore
- [x] [12.24](02-epics/EP-12-prototype-engine/stories/12.24-painel-propriedades-mutacao.md) Mutação não destrutiva de tela/props e Homologação do Marco M2
- [x] [12.25](02-epics/EP-12-prototype-engine/stories/12.25-adaptador-geracao-vanilla.md) Adaptador de geração Vanilla HTML/CSS e ES Modules
- [x] [12.26](02-epics/EP-12-prototype-engine/stories/12.26-adaptador-angular18.md) Adaptador Angular 18 (Signals & Standalone Components)
- [x] [12.27](02-epics/EP-12-prototype-engine/stories/12.27-adaptador-react18.md) Adaptador React 18+ (Hooks & Componentes Funcionais TSX)
- [x] [12.28](02-epics/EP-12-prototype-engine/stories/12.28-matriz-paridade-multiframework.md) Fábrica unificada e matriz de paridade entre frameworks
- [x] [12.29](02-epics/EP-12-prototype-engine/stories/12.29-integracao-motor-studio.md) Integração da árvore do motor ao Studio unificado
- [x] [12.30](02-epics/EP-12-prototype-engine/stories/12.30-rastreabilidade-end-to-end.md) Rastreabilidade end-to-end: tela, nó, componente e código
- [x] [12.31](02-epics/EP-12-prototype-engine/stories/12.31-piloto-completo-dis.md) Piloto completo do fluxo DIS Dispensação de Medicamentos
- [x] [12.32](02-epics/EP-12-prototype-engine/stories/12.32-homologacao-marco-m3.md) Documentação, kits de componentes e homologação final (Marco M3 Homologado)

### EP-13 Memória e conhecimento dos agentes (9/9)
- [x] [13.01](02-epics/EP-13-memoria-agentes/13.01-export-nao-destrutivo.md) Export não destrutivo, sem sugestões e com medição de tokens
- [x] [13.02](02-epics/EP-13-memoria-agentes/13.02-contrato-item-memoria.md) Contrato do item de memória (frontmatter, tipos, camadas)
- [x] [13.03](02-epics/EP-13-memoria-agentes/13.03-indice-gerado.md) Índice gerado por script com teto
- [x] [13.04](02-epics/EP-13-memoria-agentes/13.04-migracao-deduplicacao.md) Migração dos bullets e deduplicação
- [x] [13.05](02-epics/EP-13-memoria-agentes/13.05-ferramenta-save.md) Ferramenta save com upsert e recusa de segredos
- [x] [13.06](02-epics/EP-13-memoria-agentes/13.06-revisao-novo-formato.md) Revisão promove para o novo formato
- [x] [13.07](02-epics/EP-13-memoria-agentes/13.07-carregamento-duas-fases.md) Carregamento em duas fases e envelope de segurança
- [x] [13.08](02-epics/EP-13-memoria-agentes/13.08-colheita-memorias-nativas.md) Colheita das memórias nativas para a oficina
- [x] [13.09](02-epics/EP-13-memoria-agentes/13.09-faxina-periodica.md) Faxina periódica com relatório

### EP-14 Estado das telas persistido no servidor (12/12)
- [x] [14.01](02-epics/EP-14-estado-das-telas/14.01-fixtures-testes.md) Fixtures de teste independentes de projects/
- [x] [14.02](02-epics/EP-14-estado-das-telas/14.02-pre-commit-rapido.md) Pre-commit rápido com testes afetados
- [x] [14.03](02-epics/EP-14-estado-das-telas/14.03-executor-opencode.md) Executor de pacotes do opencode em worktree
- [x] [14.04](02-epics/EP-14-estado-das-telas/14.04-registro-telas.md) Registro e catálogo das 13 telas
- [x] [14.05](02-epics/EP-14-estado-das-telas/14.05-endpoints-estado.md) Serviço e endpoints de estado e histórico por tela
- [x] [14.06](02-epics/EP-14-estado-das-telas/14.06-cliente-estado.md) Cliente de estado de tela
- [x] [14.07](02-epics/EP-14-estado-das-telas/14.07-telas-chat-grupos.md) Adoção em chats, grupos, skills e projetos
- [x] [14.08](02-epics/EP-14-estado-das-telas/14.08-telas-studio-atelie.md) Adoção no Studio e no Ateliê
- [x] [14.09](02-epics/EP-14-estado-das-telas/14.09-telas-design.md) Adoção em scrum, layers, board, audit, artifacts e routines
- [x] [14.10](02-epics/EP-14-estado-das-telas/14.10-telas-paginas.md) Adoção em deploy, office, overview e diário
- [x] [14.12](02-epics/EP-14-estado-das-telas/14.12-lacunas-adocao.md) Lacunas de adoção: view ativa, artefatos, rotinas, diário e módulos restantes
- [x] [14.11](02-epics/EP-14-estado-das-telas/14.11-fechamento-ep14.md) Fechamento: documentação, MAPA e verificação

### EP-17 SQLite como sistema de registro, com RBAC e auditoria (2/13)
- [x] [17.01](02-epics/EP-17-sqlite-persistencia/17.01-fundacao-banco.md) Fundação do banco: conexão, migrações e repositórios
- [x] [17.02](02-epics/EP-17-sqlite-persistencia/17.02-chat-sessoes-mensagens.md) Sessões e mensagens do chat no banco (corrige a perda no F5)
- [ ] [17.03](02-epics/EP-17-sqlite-persistencia/17.03-estado-telas-sqlite.md) Estado e histórico das telas no banco
- [ ] [17.04](02-epics/EP-17-sqlite-persistencia/17.04-identidade-sessoes.md) Identidade local e sessões do servidor
- [ ] [17.05](02-epics/EP-17-sqlite-persistencia/17.05-trilha-auditoria.md) Trilha de auditoria encadeada por hash
- [ ] [17.06](02-epics/EP-17-sqlite-persistencia/17.06-rbac.md) RBAC: papéis, permissões e imposição por rota
- [ ] [17.07](02-epics/EP-17-sqlite-persistencia/17.07-stores-dominio.md) Stores de domínio: scrum, projetos, permissões, deploy, rotinas
- [ ] [17.08](02-epics/EP-17-sqlite-persistencia/17.08-atelie-canvas-metadados.md) Metadados e histórico do Ateliê e do Canvas
- [ ] [17.09](02-epics/EP-17-sqlite-persistencia/17.09-telemetria-jsonl.md) Telemetria e logs de execução de JSONL para tabelas
- [ ] [17.10](02-epics/EP-17-sqlite-persistencia/17.10-eventos-sessoes-canonicas.md) Consolidação do event store e das sessões canônicas
- [ ] [17.11](02-epics/EP-17-sqlite-persistencia/17.11-exportacao-markdown.md) Exportação e projeção em Markdown
- [ ] [17.12](02-epics/EP-17-sqlite-persistencia/17.12-backup-integridade.md) Backup, restauração e verificação de integridade
- [ ] [17.13](02-epics/EP-17-sqlite-persistencia/17.13-avaliacao-restante-fechamento.md) Avaliação do restante e fechamento

### EP-19 Canvas: whiteboard and mind maps (9/9)
- [x] [19.01](02-epics/EP-19-canvas/19.01-board-store-rest.md) Board store and REST (antes 16.01)
- [x] [19.02](02-epics/EP-19-canvas/19.02-assets-content-addressed.md) Content-addressed assets (antes 16.02)
- [x] [19.03](02-epics/EP-19-canvas/19.03-mindmap-island.md) Mind-map island (antes 16.03)
- [x] [19.04](02-epics/EP-19-canvas/19.04-board-island-excalidraw.md) Board island with Excalidraw (antes 16.04)
- [x] [19.05](02-epics/EP-19-canvas/19.05-selection-context-pack.md) Selection to agent context pack (antes 16.05)
- [x] [19.06](02-epics/EP-19-canvas/19.06-canvas-no-workspace-do-design.md) Canvas inside the Design workspace
- [x] [19.07](02-epics/EP-19-canvas/19.07-chat-mapa-mental-parser-e-ponte.md) Mind-map chat: outline parser and chat bridge
- [x] [19.08](02-epics/EP-19-canvas/19.08-chat-mapa-mental-lado-da-ilha.md) Mind-map chat: island side
- [x] [19.09](02-epics/EP-19-canvas/19.09-chat-quadro-diagramas-mermaid.md) Board chat: Mermaid diagrams

### EP-20 Responsividade e edição móvel (0/1)
- [ ] [20.01](02-epics/EP-20-responsividade-mobile/20.01-edicao-codigo-celular.md) Edição de código-fonte pelo celular

### EP-21 Diagramas estruturados: Mermaid nativo, Flow, ELK e modelos de IA (2/14)
- [x] [21.01](02-epics/EP-21-diagramas-estruturados/21.01-adr-formato-nativo.md) ADR-014 e contrato dos kinds
- [x] [21.02](02-epics/EP-21-diagramas-estruturados/21.02-backend-kinds.md) Backend aceita os kinds diagram e flow
- [ ] [21.03](02-epics/EP-21-diagramas-estruturados/21.03-modelo-mermaid.md) Modelo puro do diagrama Mermaid
- [ ] [21.04](02-epics/EP-21-diagramas-estruturados/21.04-ilha-mermaid.md) Ilha de diagramas Mermaid
- [ ] [21.05](02-epics/EP-21-diagramas-estruturados/21.05-chat-diagram.md) Chat do diagrama Mermaid
- [ ] [21.06](02-epics/EP-21-diagramas-estruturados/21.06-sonda-modelos.md) Sonda de modelos para diagramas
- [ ] [21.07](02-epics/EP-21-diagramas-estruturados/21.07-modelo-flow.md) Modelo puro do Flow
- [ ] [21.08](02-epics/EP-21-diagramas-estruturados/21.08-ilha-flow.md) Ilha Flow
- [ ] [21.09](02-epics/EP-21-diagramas-estruturados/21.09-layout-elk.md) Layout automático com ELK.js
- [ ] [21.10](02-epics/EP-21-diagramas-estruturados/21.10-chat-flow.md) Chat do Flow
- [ ] [21.11](02-epics/EP-21-diagramas-estruturados/21.11-vinculos.md) Vínculos
- [ ] [21.12](02-epics/EP-21-diagramas-estruturados/21.12-mermaid-para-excalidraw.md) Mermaid para Excalidraw, como ação explícita
- [ ] [21.13](02-epics/EP-21-diagramas-estruturados/21.13-spike-bpmn-c4-plantuml.md) Spike de BPMN, C4 e PlantUML
- [ ] [21.14](02-epics/EP-21-diagramas-estruturados/21.14-painel-acoes-mermaid.md) Painel de ações do Mermaid

### EP-22 Navegação de projetos (0/6)
- [ ] [22.01](02-epics/EP-22-navegacao-projetos/22.01-metadados-projeto.md) Metadados do projeto e taxonomia de categorias
- [ ] [22.02](02-epics/EP-22-navegacao-projetos/22.02-api-projetos.md) API de projetos: lista leve e gravação de metadados
- [ ] [22.03](02-epics/EP-22-navegacao-projetos/22.03-modelo-lista-projetos.md) Modelo puro da lista de projetos
- [ ] [22.04](02-epics/EP-22-navegacao-projetos/22.04-seletor-projeto.md) Seletor de projeto pesquisável no cabeçalho
- [ ] [22.05](02-epics/EP-22-navegacao-projetos/22.05-aba-projetos.md) Aba Projetos: tabela, cards, busca e filtros
- [ ] [22.06](02-epics/EP-22-navegacao-projetos/22.06-classificar-fechamento.md) Classificar pela tela e fechamento do épico

### EP-23 Host de execução persistente (7/7)
- [x] [23.01](02-epics/EP-23-host-execucao-persistente/23.01-main-sem-auto-restart.md) Main sem auto restart
- [x] [23.02](02-epics/EP-23-host-execucao-persistente/23.02-diario-execucoes-sqlite.md) Diário de execuções do chat em SQLite
- [x] [23.03](02-epics/EP-23-host-execucao-persistente/23.03-host-motores-separado.md) Host de motores em processo separado
- [x] [23.04](02-epics/EP-23-host-execucao-persistente/23.04-interrompida-retomar.md) Execução interrompida visível e retomável
- [x] [23.05](02-epics/EP-23-host-execucao-persistente/23.05-reinicio-seguro.md) Reinício seguro e aviso de reconexão
- [x] [23.06](02-epics/EP-23-host-execucao-persistente/23.06-seletor-host.md) Seletor de host: local e VPS
- [x] [23.07](02-epics/EP-23-host-execucao-persistente/23.07-host-por-checkout.md) Host de motores por checkout: porta própria, identidade e parada que diz a verdade

### EP-24 Motion design no Atelier (6/6)
- [x] [24.01](02-epics/EP-24-motion-design/24.01-formato-motion-validador.md) Formato motion@1, validador e armazenamento
- [x] [24.02](02-epics/EP-24-motion-design/24.02-runtime-timeline-iframe.md) Runtime da timeline no iframe (seek, play, pause)
- [x] [24.03](02-epics/EP-24-motion-design/24.03-player-atelier.md) Player no Atelier: transporte, scrub e modo Motion
- [x] [24.04](02-epics/EP-24-motion-design/24.04-tools-agente-motion.md) Tools do agente para criar e ajustar a timeline
- [x] [24.05](02-epics/EP-24-motion-design/24.05-exportacao-video.md) Exportação de vídeo (WebM, MP4, GIF) em job assíncrono
- [x] [24.06](02-epics/EP-24-motion-design/24.06-painel-timeline-keyframes.md) Painel de timeline com faixas e keyframes editáveis

### EP-25 Escopos, artefatos e distribuição aberta (0/13)
- [ ] [25.01](02-epics/EP-25-escopos-artefatos-distribuicao/25.01-manifesto-funcionalidades-escopos.md) Manifesto de funcionalidades e escopos
- [ ] [25.02](02-epics/EP-25-escopos-artefatos-distribuicao/25.02-contexto-escopo-workspace-pessoal.md) Contexto de escopo explícito e workspace pessoal
- [ ] [25.03](02-epics/EP-25-escopos-artefatos-distribuicao/25.03-registro-artefatos.md) Registro de artefatos com id estável e dono
- [ ] [25.04](02-epics/EP-25-escopos-artefatos-distribuicao/25.04-mover-copiar-artefatos.md) Mover e copiar artefatos entre donos
- [ ] [25.05](02-epics/EP-25-escopos-artefatos-distribuicao/25.05-launcher-sem-projeto.md) Launcher com seletor de projeto e Sem projeto
- [ ] [25.06](02-epics/EP-25-escopos-artefatos-distribuicao/25.06-funcionalidades-opcionais.md) Janelas próprias de chat, mapa mental, quadro livre e diagramas, sem projeto
- [ ] [25.07](02-epics/EP-25-escopos-artefatos-distribuicao/25.07-atelie-prototipo-reatribuicao.md) Reatribuição de protótipo entre projetos
- [ ] [25.08](02-epics/EP-25-escopos-artefatos-distribuicao/25.08-docker-primeira-execucao.md) Empacotamento Docker e primeira execução guiada
- [ ] [25.09](02-epics/EP-25-escopos-artefatos-distribuicao/25.09-abertura-repositorio.md) Abertura do repositório: licença, créditos e doação
- [ ] [25.10](02-epics/EP-25-escopos-artefatos-distribuicao/25.10-atelie-sem-projeto.md) Ateliê com janela e rota próprias, sem projeto
- [ ] [25.11](02-epics/EP-25-escopos-artefatos-distribuicao/25.11-servidor-aceita-espaco-pessoal.md) Servidor aceita o espaço pessoal no Design, no estado das telas e na lista de projetos
- [ ] [25.12](02-epics/EP-25-escopos-artefatos-distribuicao/25.12-spa-sem-projeto-e-rotas.md) SPA com Sem projeto e rotas próprias de quadro livre, mapa mental e diagramas
- [ ] [25.13](02-epics/EP-25-escopos-artefatos-distribuicao/25.13-mover-copiar-no-catalogo.md) Mover e copiar para projeto no catálogo do Canvas

### EP-27 Edição de vídeo gravado (0/12)
- [ ] [27.00](02-epics/EP-27-edicao-video-gravado/27.00-spikes-descoberta.md) Spikes A e B e relatorio de descoberta (implementada, aguardando aceite)
- [ ] [27.01](02-epics/EP-27-edicao-video-gravado/27.01-adr-contrato-video-edit.md) ADR de edicao de video gravado e contratos video-edit@1 e captions@1 (implementada, aguardando aceite)
- [ ] [27.02](02-epics/EP-27-edicao-video-gravado/27.02-doctor-pastas.md) video-doctor e convencao de pastas do video (implementada, aguardando aceite)
- [ ] [27.03](02-epics/EP-27-edicao-video-gravado/27.03-sonda-midia.md) Sonda de midia (implementada, aguardando aceite)
- [ ] [27.04](02-epics/EP-27-edicao-video-gravado/27.04-transcricao.md) Transcricao com tempo por palavra (implementada, aguardando aceite)
- [ ] [27.05](02-epics/EP-27-edicao-video-gravado/27.05-cortes-por-pausa.md) Cortes automaticos por pausa (implementada, aguardando aceite)
- [ ] [27.06](02-epics/EP-27-edicao-video-gravado/27.06-camada-legenda.md) Camada de legenda captions@1 com PNG e alfa (implementada, aguardando aceite)
- [ ] [27.07](02-epics/EP-27-edicao-video-gravado/27.07-composicao-render-job.md) Composicao e render como job (implementada, aguardando aceite)
- [ ] [27.08](02-epics/EP-27-edicao-video-gravado/27.08-conferencia-automatica.md) Conferencia automatica do video (implementada, aguardando aceite)
- [ ] [27.09](02-epics/EP-27-edicao-video-gravado/27.09-ferramentas-agente-skill.md) Ferramentas de agente, skill e ponto de aprovacao (implementada, aguardando aceite)
- [ ] [27.10](02-epics/EP-27-edicao-video-gravado/27.10-perfil-estilo-referencias.md) Perfil de estilo por referencias
- [ ] [27.11](02-epics/EP-27-edicao-video-gravado/27.11-painel-react.md) Painel de video em ilha React (implementada, aguardando aceite)

### EP-28 Recortes de vídeos longos e lives (1/12)
- [ ] [28.01](02-epics/EP-28-recortes-de-videos-longos/28.01-destinos-formatos.md) Destinos e formatos de saida (implementada, aguardando aceite)
- [ ] [28.02](02-epics/EP-28-recortes-de-videos-longos/28.02-fonte-longa.md) Fonte longa: sonda, transcricao e indice por tempo (implementada, aguardando aceite)
- [ ] [28.03](02-epics/EP-28-recortes-de-videos-longos/28.03-sugestao-de-trechos.md) Sugestao de trechos pelo texto
- [ ] [28.04](02-epics/EP-28-recortes-de-videos-longos/28.04-marcacao-manual.md) Marcacao manual de trechos na tela
- [ ] [28.05](02-epics/EP-28-recortes-de-videos-longos/28.05-recortes-em-lote.md) Recortes em lote a partir de uma fonte
- [ ] [28.06](02-epics/EP-28-recortes-de-videos-longos/28.06-painel-de-recortes.md) Painel de recortes e legenda horizontal
- [ ] [28.07](02-epics/EP-28-recortes-de-videos-longos/28.07-fonte-de-varias-horas.md) Fonte de varias horas (lives de ate 8 h)
- [ ] [28.08](02-epics/EP-28-recortes-de-videos-longos/28.08-importacao-por-caminho-local.md) Importar gravacao do disco sem upload
- [ ] [28.09](02-epics/EP-28-recortes-de-videos-longos/28.09-fila-de-video-persistente.md) Fila de video persistente no SQLite
- [ ] [28.10](02-epics/EP-28-recortes-de-videos-longos/28.10-spike-modo-de-sugestao.md) Spike: regras locais, Ollama ou motor externo na sugestao de trechos
- [ ] [28.11](02-epics/EP-28-recortes-de-videos-longos/28.11-transcricao-progressiva.md) Transcricao progressiva (implementada, aguardando aceite; CP-08 manual pendente)
- [x] [28.12](02-epics/EP-28-recortes-de-videos-longos/28.12-spike-outros-modelos.md) Spike: outros modelos e quadros do video na sugestao de trechos (aceita em 2026-12-01)

### EP-29 Atas de reunião (0/0)
Backlog: histórias ainda não detalhadas (ver o [README do épico](02-epics/EP-29-atas-de-reuniao/README.md)).

### EP-30 Criação de vídeos do zero (8/13)
- [x] [30.01](02-epics/EP-30-criacao-de-videos-do-zero/30.01-adr-e-contrato-de-cenas.md) ADR-023 e contrato video-scenes@1 (aceita em 2026-12-03)
- [x] [30.02](02-epics/EP-30-criacao-de-videos-do-zero/30.02-perfil-de-estilo.md) Perfil de estilo e preset editorial (aceita em 2026-12-03)
- [x] [30.03](02-epics/EP-30-criacao-de-videos-do-zero/30.03-blocos-animados-lote-1.md) Blocos animados, lote 1 (aceita em 2026-12-03)
- [x] [30.04](02-epics/EP-30-criacao-de-videos-do-zero/30.04-compilador-de-cenas.md) Compilador de cenas para tela do Atelier e motion@1 (aceita em 2026-12-03)
- [x] [30.05](02-epics/EP-30-criacao-de-videos-do-zero/30.05-roteiro-para-cenas-pelo-agente.md) Roteiro e cenas pelo agente, com aprovação (aceita em 2026-12-03)
- [x] [30.06](02-epics/EP-30-criacao-de-videos-do-zero/30.06-primeiro-video-mudo.md) Primeiro vídeo do zero, sem som (marco 1) (aceita em 2026-12-03)
- [x] [30.07](02-epics/EP-30-criacao-de-videos-do-zero/30.07-spike-de-audio.md) Spike: voz, efeitos e música (aceita em 2026-12-03)
- [x] [30.08](02-epics/EP-30-criacao-de-videos-do-zero/30.08-sincronia-palavra-a-palavra.md) Legenda cinética sincronizada com a voz (aceita em 2026-12-03)
- [ ] [30.09](02-epics/EP-30-criacao-de-videos-do-zero/30.09-exportar-motion-com-audio.md) Exportar o motion com som (marco 2)
- [ ] [30.10](02-epics/EP-30-criacao-de-videos-do-zero/30.10-blocos-animados-lote-2.md) Blocos animados, lote 2
- [ ] [30.11](02-epics/EP-30-criacao-de-videos-do-zero/30.11-transicoes-de-camera.md) Transições de câmera
- [ ] [30.12](02-epics/EP-30-criacao-de-videos-do-zero/30.12-painel-de-cenas.md) Painel de cenas
- [ ] [30.13](02-epics/EP-30-criacao-de-videos-do-zero/30.13-perfil-de-estilo-por-referencias.md) Perfil de estilo por referências

### EP-31 Browser Runtime (4/11)
Planejado: histórias 31.00 a 31.10 listadas no [README do épico](02-epics/EP-31-browser-runtime/README.md), ainda sem arquivo próprio.
- [x] 31.00 Spike: Playwright proprio x Agent Browser como interface do agente, medindo tokens por tarefa, robustez e Windows (aceita em 2026-11-30: camada propria; [relatorio](../features/ep-31-browser-spike/report.md))
- [x] [31.01](02-epics/EP-31-browser-runtime/31.01-contrato-browser-job.md) Contrato `browser-job@1` e fila persistente de automacoes (aceita em 2026-12-01)
- [x] [31.02](02-epics/EP-31-browser-runtime/31.02-executor-no-engine-host.md) Executor de automacoes no engine host (aceita em 2026-12-01)
- [ ] 31.03 Cofre de segredos local (cifrado, fora do contexto do LLM) e sessoes por site com expiracao (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))
- [ ] 31.04 Evidencias: screenshot, download, HAR, log e resultado estruturado ligados ao registro de artefatos (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))
- [x] [31.05](02-epics/EP-31-browser-runtime/31.05-servidor-mcp-harness-browser.md) Servidor MCP harness-browser e modo interativo (aceita em 2026-12-01)
- [ ] [31.06](02-epics/EP-31-browser-runtime/31.06-politica-injecao-requires-input.md) Politica de dominios, defesa contra prompt injection da pagina, parada em login/CAPTCHA (`REQUIRES_INPUT`) (implementada, aguardando aceite)
- [ ] 31.07 Aprovacao de acoes sensiveis reaproveitando `workflow-approval` (sem quarto mecanismo) (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))
- [ ] 31.08 Painel Browser Automation Center (ilha React): fila, execucoes, evidencias, aprovacoes, sessoes (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))
- [ ] 31.09 Agendamento: acao `browser` nas rotinas, com idempotencia por janela (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))
- [ ] 31.10 (Adiado) Worker headless em VPS (Docker) (ver o [README do épico](02-epics/EP-31-browser-runtime/README.md))

### EP-32 Accounting Intelligence (0/5)
Backlog: histórias 32.00 a 32.04 listadas no [README do épico](02-epics/EP-32-accounting-intelligence/README.md).
- [ ] 32.00 Levantamento operacional com a contadora: lista de clientes por UF/municipio, portais e softwares usados, frequencia e tempo de cada tarefa, tipo de certificado, onde ha CAPTCHA, o que ja tem API (ver o [README do épico](02-epics/EP-32-accounting-intelligence/README.md))
- [ ] 32.01 Nucleo de clientes e empresas (CNPJ, IE, IM, regime, CNAE, socios, enderecos) com isolamento por cliente (ver o [README do épico](02-epics/EP-32-accounting-intelligence/README.md))
- [ ] 32.02 Contrato `adapter@1` (sistemas, operacoes, autenticacao, dados exigidos, consulta x submissao, precisa de aprovacao) e catalogo de portais (ver o [README do épico](02-epics/EP-32-accounting-intelligence/README.md))
- [ ] 32.03 Primeiro workflow, **so leitura**, escolhido no 32.00 pela matriz frequencia x tempo x risco x API disponivel (ver o [README do épico](02-epics/EP-32-accounting-intelligence/README.md))
- [ ] 32.04 Documentos e comprovantes por empresa, ligados as evidencias do EP-31 (ver o [README do épico](02-epics/EP-32-accounting-intelligence/README.md))

### EP-33 Agentes persistentes (0/18)
Planejado: histórias em 8 fases no [README do épico](02-epics/EP-33-agentes-persistentes/README.md).
- [ ] 33.01 Contrato de agente v3 no DAI (modelo e reserva, permissoes, rotinas) e versao usada em cada execucao (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.02 Agentes levados aos quatro motores pelos adaptadores (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.03 Tela de agentes: lista, criar, editar, publicar, arquivar (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.04 Memoria do agente por projeto no `tools/memory.js` (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.05 Oficio do agente: proposta de licao, aprovacao uma a uma, recusa de dado de projeto (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.06 Sessoes, fila, pausa e retomada no engine host (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.07 Rotinas e webhook assinado ligados ao agente (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.08 Caixa de entregas: aprovar, editar ou descartar (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.09 Spike: o que cada motor consegue bloquear ou perguntar (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.10 Politica por acao aplicada na execucao, orcamento e trilha (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.11 Painel de permissoes: matriz agente x acao x projeto (CRUD) (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.12 Navegador proprio: perfil e sessoes por agente (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.13 Conectores com credencial (Gmail, Todoist) via MCP e cofre (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.14 Editor visual de workflows com os 10 tipos de no (candidato a epico proprio) (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.15 Camada cognitiva observacional: experiencias com origem e data (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.16 Hipoteses com evidencias a favor e contra, reflexao sob demanda (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.17 Autorrepresentacao operacional e experimentos comparados com linha de base (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))
- [ ] 33.18 Importar os agentes do OpenBot: piloto com 2 ou 3, depois os demais (ver o [README do épico](02-epics/EP-33-agentes-persistentes/README.md))

### EP-34 Sinais de audiência para recortes (0/0)
Backlog: histórias ainda não detalhadas; nasce do spike da 28.10 (ver o [README do épico](02-epics/EP-34-sinais-de-audiencia/README.md)).

### EP-35 Qualidade dos recortes (0/5)
- [ ] [35.01](02-epics/EP-35-qualidade-dos-recortes/35.01-cortes-em-serie.md) Cortes em serie: varios verticais e um horizontal de um trecho denso
- [ ] [35.02](02-epics/EP-35-qualidade-dos-recortes/35.02-corte-por-entidade.md) Cortar por entidade: nomes, regioes e simbolos (parcial: dados prontos, filtro da lista aguarda prototipo)
- [ ] [35.03](02-epics/EP-35-qualidade-dos-recortes/35.03-inicio-com-premissa.md) Inicio do corte recua para incluir a pergunta ou a premissa (implementada, aguardando aceite)
- [ ] [35.04](02-epics/EP-35-qualidade-dos-recortes/35.04-titulo-gancho.md) Titulo gancho junto com cada corte (implementada, aguardando aceite)
- [ ] [35.05](02-epics/EP-35-qualidade-dos-recortes/35.05-ajuste-da-pessoa-como-sinal.md) O ajuste que a pessoa faz no corte vira medida e exemplo (implementada, aguardando aceite)

### EP-36 Governança e rastreabilidade do repositório Harness (1/7)
- [x] [36.01](02-epics/EP-36-governanca-repositorio/36.01-scrum-espelha-indice.md) O quadro do Scrum espelha o índice de épicos
- [ ] [36.02](02-epics/EP-36-governanca-repositorio/36.02-catalogo-unico-de-regras.md) Catálogo único de regras do repositório
- [ ] [36.03](02-epics/EP-36-governanca-repositorio/36.03-contrato-de-camadas.md) Contrato de agentes, skills e workflows e regra de sobrescrita
- [ ] [36.04](02-epics/EP-36-governanca-repositorio/36.04-rastreio-do-harness.md) Configuração de rastreio do Harness e adapter node:test
- [ ] [36.05](02-epics/EP-36-governanca-repositorio/36.05-mapa-em-camadas-e-telas.md) Inventário de telas, protótipos e mapa em camadas (piloto)
- [ ] [36.06](02-epics/EP-36-governanca-repositorio/36.06-gate-de-governanca.md) Gate de governança no done-check
- [ ] [36.07](02-epics/EP-36-governanca-repositorio/36.07-main-livre-para-merge.md) O main fica livre para merge com vários chats em paralelo

### EP-37 Editor de recorte no card (0/4)
- [ ] [37.01](02-epics/EP-37-editor-de-recorte-no-card/37.01-passos-de-5-e-10-segundos.md) Passos de 5 s e 10 s no ajuste de inicio e fim (implementada, aguardando aceite)
- [ ] [37.02](02-epics/EP-37-editor-de-recorte-no-card/37.02-editor-dentro-do-card.md) Player, controles, faixas e transcricao dentro do card (implementada, aguardando aceite)
- [ ] [37.03](02-epics/EP-37-editor-de-recorte-no-card/37.03-enquadramento-e-destinos.md) Enquadramento no formato do destino, varios destinos e abas por tipo (parcial: contrato e render prontos, interface pendente)
- [ ] [37.04](02-epics/EP-37-editor-de-recorte-no-card/37.04-controle-pelas-faixas.md) Arrastar inicio e fim nas faixas e andar a faixa de zoom (implementada, aguardando aceite)

## Trabalho disponível agora

Os três chats usam o motor OpenCode; o que os distingue é a **frente**, e é ela que aparece no campo `owner` do ledger e nas assinaturas (`opencode/qualidade`, `opencode/jira`, `opencode/deploy`).

1. **opencode/qualidade:** 09.02 (event log, projeções e recuperação SSE) em andamento; 09.04 e 09.05 detalhadas em documentação; 11.05 (regressão automatizada) e a dívida de tipos. Destrava o restante do EP-09.
2. **opencode/deploy:** EP-10 encerrado (5/5): pipelines, saude por ambiente, linha do tempo com logs, acoes autorizadas e paridade com o escritorio; proxima frente: EP-11 (11.04 e 11.05) ou apoio ao EP-09.
3. **opencode/jira:** integração com o Jira (snapshot, consulta e sincronização com o quadro).
4. EP-03, EP-06, EP-08, EP-09, EP-13 e EP-14 encerrados (9/9, 5/5, 8/8, 6/6, 9/9 e 12/12); EP-11 encerrado (5/5); EP-24 encerrado (6/6); 170/296 global (EP-23 encerrado (7/7); EP-17 em andamento; EP-20 e EP-22 planejados; EP-21 em andamento, 21.01 e 21.02 aceitas). Cada chat commita apenas os arquivos da própria frente, por caminho.
5. A próxima história de EP-09/EP-10/EP-11 deve ser criada e aceita a partir do template antes da implementação.
6. Código parcial já existente em EP-02, EP-04, EP-05 e EP-06 deve ser reconciliado com os critérios da respectiva história antes de alterar qualquer contador.
7. A divisão completa e os handoffs obrigatórios estão no [painel de coordenação](05-progress/multi-agent-sync.md).

EP-00, EP-01, EP-02, EP-03, EP-04, EP-05, EP-06, EP-07, EP-08 e EP-12 estão encerrados.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `01-architecture/` | Estado atual, arquitetura-alvo e mapa de dependências |
| `02-epics/` | Um README por épico e um documento por história |
| `03-decisions/` | ADRs |
| `04-test-plans/` | Planos de teste por épico ou vertical |
| `05-progress/` | Status real, evidências e próximos passos |
| `_templates/` | Modelos de história, ADR e plano de teste |

Os documentos `01` a `08` na raiz desta pasta são o diagnóstico da Fase 0 e continuam válidos como fonte.

### EP-38 Harness Business, motor de localizacao (0/10)
- [ ] [38.00](02-epics/EP-38-harness-business/38.00-discovery-curto-e-decisoes-de-produto.md) Discovery curto: reutilizacao, lacunas e decisoes de produto do piloto (implementada, aguardando aceite)
- [ ] [38.01](02-epics/EP-38-harness-business/38.01-pesquisa-e-amostra-de-provedores.md) Pesquisa de provedores e amostra comparativa (parcial: matriz feita, amostra bloqueada pelo Overpass fora do ar)
- [ ] [38.02](02-epics/EP-38-harness-business/38.02-contratos-do-motor.md) Contratos scan-job@1, place-record@1 e porta do provedor (implementada, aguardando aceite)
- [ ] [38.03](02-epics/EP-38-harness-business/38.03-persistencia-sqlite-e-geo.md) Persistencia em SQLite com proveniencia e consulta espacial (implementada, aguardando aceite)
- [ ] [38.04](02-epics/EP-38-harness-business/38.04-scan-assincrono.md) Scan assincrono com estados, falha parcial, cancelamento e teto de custo (implementada, aguardando aceite)
- [ ] [38.05](02-epics/EP-38-harness-business/38.05-adaptador-do-primeiro-provedor.md) Adaptador do primeiro provedor (piloto) (implementada, aguardando aceite)
- [ ] [38.06](02-epics/EP-38-harness-business/38.06-normalizacao-e-duplicidades.md) Normalizacao e sugestao de duplicidades com evidencia (implementada, aguardando aceite)
- [ ] [38.07](02-epics/EP-38-harness-business/38.07-prototipo-mapa-lista-detalhe.md) Prototipo navegavel: mapa, lista e detalhe (prototipo aprovado pela pessoa em 2026-12-07; aguardando aceite formal)
- [ ] [38.08](02-epics/EP-38-harness-business/38.08-ilha-do-scanner.md) Ilha React do scanner (mapa, lista, detalhe, revisao) (implementada, aguardando aceite)
- [ ] [38.09](02-epics/EP-38-harness-business/38.09-aceite-do-vertical-slice.md) Aceite do vertical slice e decisao sobre a proxima fatia (nao iniciada: depende do piloto real)
