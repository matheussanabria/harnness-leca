# Matriz AS-IS / TO-BE / GAP

Data: 2026-12-03. Tamanho relativo: P, M, G. "Existe" significa presente no codigo ou contrato lido, nao testado nesta analise.

| Capacidade | AS-IS | TO-BE | GAP | Tam. | Historia |
|---|---|---|---|---|---|
| Definicao de agente | DAI contrato 2 (`AGENT.md` + `manifest.yaml`) | Mesmo contrato + `runtime.yaml` | Esquema e validador do sidecar | M | 33.01 |
| Camadas e escopo | DAI, global, projeto em `tools/lib/layers/`; item especifico substitui | Igual para definicao; intersecao para permissao | Regra de intersecao | P | 33.01 |
| Versoes | Git e campo `version` | Versao publicada imutavel por execucao | Registro da versao usada | M | 33.01 |
| Motores | Export de instrucoes por motor | Agente disponivel nos quatro | Projecao do agente | M | 33.02 |
| Tela de agentes | Lista de agentes DAI no chat; camadas com criar e remover no projeto | Criar, editar, publicar, arquivar | Tela propria | G | 33.03 |
| Memoria | Escopos global e projeto | + agente no projeto e oficio | Dois escopos, fila de aprovacao | M | 33.04, 33.05 |
| Execucao | Chat e workflow runner | Sessao e fila por agente, pausa | Entidades e tabelas | G | 33.06 |
| Rotinas | Acoes fixas, motores claude e opencode, Agendador do Windows | Ligadas ao agente, no host, com webhook | Agendador e webhook | M | 33.07 |
| Entregas | Artefatos registrados | Caixa de revisao por agente | Estados de revisao | M | 33.08 |
| Permissoes | `manifest.how_much` (texto no prompt), hooks do DAI no Claude, cartoes do Claude | Politica por acao aplicada em execucao | Aplicacao por motor e trilha | G | 33.09, 33.10 |
| Painel de permissoes | Nao ha | Matriz agente x acao x projeto | Tela e API | M | 33.11 |
| Modelo e reserva | Roteamento por tarefa, HIA, 9Router | Principal e reserva por agente | Politica por agente | M | 33.01, ADR-030 |
| Navegador | `harness-browser` com politica de dominios | Perfil e sessoes por agente | Cofre, evidencias, aprovacao | G | 33.12, EP-31 |
| Conectores | MCP por projeto | Com credencial, por agente | Cofre | M | 33.13 |
| Workflows | Manifests DAI (estados) + lista em JS no Harness | Uma fonte; editor de grafo | Eliminar duplicacao; ADR-028 | G | 33.14 |
| Camada cognitiva | Nao ha | Experiencias, hipoteses, reflexao | Tudo | G | 33.15 a 33.17 |
| Agentes do OpenBot | Fora do Harness | 18 importados | Inventario e importacao | M | 33.18 |
| Observabilidade | Telemetria e eventos de chat e workflow | Por agente, versao, custo e politica | Campos na execucao | M | 33.06, 33.10 |
