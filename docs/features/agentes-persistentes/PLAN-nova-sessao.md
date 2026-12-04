# EP-33: plano para a proxima sessao

Data: 2026-12-04 (segunda passagem). Leia este arquivo primeiro; ele substitui o historico.

## Onde esta o trabalho
- Worktree `.claude/worktrees/ep-33-agentes`, branch `docs/ep-33-agentes-persistentes`. Tudo commitado, sem push.
- **Fora do main.** O checkout principal tinha entradas sem commit no registro executivo, de outra sessao. Antes do merge: conferir que estao commitadas, trazer o main para a branch, renumerar `docs/executive/log.jsonl`, `node tools/mapa.js build --write`.
- DAI (`harness-dai`): contrato v3 mesclado em `dev` (c9a0cf3), sem push.

## Feito
| Item | Estado |
|---|---|
| 33.01 contrato de agente v3 | No DAI |
| 33.04 e 33.05 memoria por agente, fila de licoes, pagina `/agentes` | Na branch, revisado na mesma sessao (sem revisor independente) |
| Defeito: descricao com `#` sumia | Corrigido na branch |
| 33.19 indice SQLite e memoria essencial | Implementada em 2026-12-04, **sem commit** e sem revisor independente; o passo 1 abaixo esta feito |

`story done-check` nao rodou: na worktree o projeto `harness-leca` nao existe.

## Proximos passos
1. Implementar a 33.19 (`33.19-indice-sqlite-e-memoria-essencial.md`, `04-prototype-memoria.html`, CP-17 a CP-21). Adotado sem resposta do usuario, a confirmar: teto de 10 essenciais por agente; marca so no oficio e na memoria do agente no projeto.
2. Baixar os artefatos do OpenBot da VPS (ver abaixo).
3. Merge no main.
4. Depois: passo 5 do plano original (prototipo de Ambientes, "onde executa", Desktop, evidencias), 33.02/33.03, importador 33.18.

## VPS (artefatos do OpenBot)
- Acesso ja documentado em `harness-dai/vps-runbook/README.md` (chave dedicada, OpenBot em `/opt/openbot`). O usuario pediu que o agente faca o maximo e delegue so o indispensavel.
- **Bloqueio em 2026-12-04:** portas 22 e 3000 fechadas a partir desta maquina; 80 e 443 abertas. O IP publico era `45.166.182.25`; o runbook libera `45.166.182.229`. O usuario disse que o firewall ja estava liberado; o teste seguinte continuou falhando.
- Com o SSH aberto: somente leitura; listar `/data/OpenBot/Shared` com tamanhos; informar nomes e tamanhos e esperar o sim antes de baixar; baixar para `C:\\Backup\\openbot`, fora do repositorio; nao executar nada baixado; procurar segredos; atualizar o IP no runbook.

## Material recebido (fora do git, em Downloads)
- `agentes-2026-12-04.md`: 18 agentes, todos com acesso total e aprovacao automatica (o importador nao herda).
- `skills-todas/`: 11 skills. Revisar antes de importar: `receber.py` (servidor local com CORS aberto) e a skill de acesso remoto (abre tunel publico).
- `memorias-dos-agentes-2026-12-04.json` e `.md`: 59 memorias de 6 agentes, todas automaticas e pesquisaveis; 46 passam de 140 caracteres. Recomendado: importar como pendentes de revisao (ainda nao confirmado).

## Limites conhecidos
- Um agente com terminal consegue aprovar a propria licao pela API local (RF6 da 33.05 parcial ate a 33.10).
- A aba Memoria mostra licoes decididas, inclusive recusadas, em qualquer projeto.
- O seletor de projeto do menu e o campo da pagina `/agentes` nao sincronizam.
- A memoria do agente ainda nao entra nas conversas dos motores.
- Teste `CP-09` de `project-meta-http` e `CP-06` do menu lateral falham sob carga e passam isolados.

## Pendencias do usuario
- Liberar o SSH da VPS para o IP atual.
- Dominio: ainda falta saber local, tipo de acesso e relatorios (33 passo 10).
- Nos extras do editor (Ferramenta MCP, Navegador, Esperar): confirmar.
- Emenda do ADR-026 e detalhes do ADR-027 seguem em revisao.

## Cuidados
- O hook do DAI barra um comando que cite o checkout em `main` junto com `git commit`: fazer o commit em chamada separada.
- Scripts em heredoc ou python perderam barras invertidas nesta maquina: escrever o script com a ferramenta de arquivo.

## Prompt para abrir a nova sessao
> Continue o EP-33. Leia `.claude/worktrees/ep-33-agentes/docs/features/agentes-persistentes/PLAN-nova-sessao.md`. Primeiro teste o SSH da VPS e me diga so o que depende de mim; depois implemente a 33.19.
