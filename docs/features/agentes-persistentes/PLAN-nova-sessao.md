# EP-33: plano para a proxima sessao

Data: 2026-12-04. Leia este arquivo primeiro; ele substitui o historico da conversa.

## Onde esta o trabalho
- Worktree `.claude/worktrees/ep-33-agentes`, branch `docs/ep-33-agentes-persistentes`. **Nada commitado.** O `main` esta 1 commit a frente.
- Outras sessoes estao ativas: o checkout principal tem alteracoes de terceiros (EP-30, UI, mapa). Nao tocar.

## Ler, nesta ordem
1. `docs/harness-evolution/02-epics/EP-33-agentes-persistentes/README.md` (MVP e requisitos)
2. `docs/harness-evolution/03-decisions/ADR-025`, `ADR-026`, `ADR-027`
3. `03-prototype.html` e `discovery/` (os avisos no topo dizem o que foi revisto)

## Decisoes do usuario
- Escopo completo; autonomia padrao L2; licao aprovada uma a uma; agentes globais e de projeto.
- DAI define (contrato v3), Harness cria, executa e sincroniza: Harness, depois DAI, depois Claude Code.
- Agentes do OpenBot migrados para o formato do DAI. Editor visual no MVP. Agentes do DAI ganham memoria.
- Modelo de execucao hibrido (ADR-027). Seguir para implementacao em nova sessao.

## Estado das aprovacoes
| Item | Estado |
|---|---|
| ADR-025, base do ADR-026, primeiro recorte, modelo hibrido | Aprovados |
| Emenda do ADR-026 (v3, sincronizacao) e detalhes do ADR-027 | Em revisao |
| Prototipo v3 | Mostrado; o usuario mandou seguir para implementacao sem dizer "aprovado". **Confirmar na primeira resposta** |
| Ambientes, "onde executa", no Desktop, evidencias | Propostos; **ainda nao estao no prototipo** |

## Passos
| # | Entrega | Pronto quando |
|---|---|---|
| 0 | Confirmar o prototipo; pedir autorizacao de commit da branch; trazer o `main` | Branch commitada e atualizada |
| 1 | Historias 33.01, 33.04, 33.05 em arquivo, com BDD `CP-nn` (rota completa) | Usuario aceita os criterios |
| 2 | Contrato de agente v3 no `harness-dai`: template, `validate_agent.py`, export, metamodelo | `validate_all.py` passa; v2 continua valido |
| 3 | Memoria por agente: "agente no projeto" e "oficio" em `tools/lib/memory/` | Testes de isolamento entre dois projetos e recusa de segredo |
| 4 | Fila de licoes e aprovacao, aba Memoria, com `frontend-engineer` | Criterios de aceite do recorte (`discovery/IMPLEMENTATION_ROADMAP.md`) |
| 5 | Prototipo das telas de Ambientes, "onde executa", Desktop e evidencias | Aprovado antes de codar |
| 6 | Tela de agentes e sincronizacao com o DAI | Commit no DAI so com aprovacao |
| 7 | Importador dos agentes do OpenBot | Depende da pendencia A |
| 8 | ADR-028 (formato do grafo) e editor visual com execucao sequencial | ADR aceito antes do codigo |
| 9 | Teste ponta a ponta em DES | Depende de 33.09, 33.10 e da liberacao da rede |
| 10 | Dominio: exportar plano de contas e balancete | Depende da pendencia B e do desenho de Tier 3 |

O recorte da proxima sessao sao os passos 0 a 4. Os demais nao comecam sem ele.

O recorte aprovado dizia "sem mudar nada no DAI"; a decisao pelo contrato v3 veio depois. Por isso o passo 3 nao depende do passo 2 e o v2 tem de continuar funcionando.

## Pendencias do usuario
- **A. Agentes do OpenBot:** resolvida em 2026-12-04. Exportacao com 18 agentes em `~/Downloads/agentes-2026-12-04.md` (fora do git; textos das 11 skills recebidos depois em `~/Downloads/skills-todas`, fora do git). Todos vem com acesso total e aprovacao automatica: o importador nao herda isso.
- **B. Dominio:** ainda nao instalado nesta maquina; sera na maquina da namorada do usuario. Uso muitas vezes por dia e para muitas empresas. Falta saber (ela responde): local, area de trabalho remota ou web, e quais relatorios alem de plano de contas e balancete.
- **C. Nos extras** (Ferramenta MCP, Navegador, Esperar): confirmar.

## Cuidados
- `harness-dai` (`git/DAI`) esta na branch `dev`, 19 commits a frente do remoto e com um arquivo modificado: usar branch ou worktree proprio, sem levar o que ja esta la.
- Regras do projeto: worktree para codigo; testes com `npm test`; atualizar o mapa; `node tools/scrum.js story done-check` antes de declarar entrega.
- Registro executivo: ha entradas no checkout principal e na worktree com ids que podem colidir; renumerar no merge.
- ADR-029 a 031 listados no diagnostico seguem sem escrever; o 027 virou ambientes de execucao, entao o contrato de ferramenta passa a ser o 032.
- O aceite da 31.06 continua sem commit no checkout principal.
- Nao conferido: se os motores informam custo por tool; o que cada motor consegue bloquear (33.09).

## Prompt para abrir a nova sessao
> Continue o EP-33. Leia `.claude/worktrees/ep-33-agentes/docs/features/agentes-persistentes/PLAN-nova-sessao.md` e siga os passos 0 a 4. Declare a rota e confirme comigo o prototipo antes de codar.
