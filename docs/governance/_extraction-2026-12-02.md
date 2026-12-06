# Extração das regras do Harness (história EP-36.02, passo 1)

Documento de trabalho, em português, para o usuário. Só extração e proposta: nenhuma decisão foi gravada em `CLAUDE.md`, `global/instructions.md`, `projects/harness-leca/instructions.md`, memórias, `AGENTS.md` ou `rota-curta.md`. O catálogo rascunho está em [rules.md](rules.md).

Chaves: CL = `CLAUDE.md`; GI = `global/instructions.md`; PI = `projects/harness-leca/instructions.md`; RC = `docs/delivery/rota-curta.md`; AG = `AGENTS.md` da raiz; EC = `tools/lib/export/codex.js` (bloco gerado); M-g / M-p = memórias `feedback` global / do projeto. GI, PI e memórias não são rastreadas pelo git; as linhas citadas são do checkout principal.

## 1. Tabela de trabalho: onde cada regra aparece

| Regra | CL | GI | PI | RC | AG / EC | Memória |
|---|---|---|---|---|---|---|
| R-01..03 idioma | - | 4 | 15 | - | - | M-g bilingual 10-14; M-p planning-in-portuguese 10-14 |
| R-04, R-05 links e respostas claras | - | - | - | - | - | M-p link-cited-documents, pending-items-need-direct-links, clear-navigable-replies |
| R-06 tamanho de arquivo | 23 | 7 | - | - | AG 22 | - |
| R-07 sem God Files | 23 | 7 | - | - | AG 23 | - |
| R-08 responsabilidade única | 23 | 7 | - | - | AG 24 | - |
| R-09 ícones sem emoji | 24 | 8 | - | - | AG 26 | - |
| R-10 mapa na mesma tarefa | 25 | 9 | 10 | - | - | - |
| R-11 estrutura do mapa | 25 | - | - | - | - | - |
| R-12 achar pelo mapa | - | - | 10 | - | AG 40; EC 46 | - |
| R-13 worktree | - | 10 | - | 25 | EC 49 | (reference) main-branch-workflow |
| R-14 merge verificado | - | 10 | - | - | - | M-p autonomy 14 |
| R-15 commit e PR com aprovação | - | - | - | 28 | - | M-p definition-of-done 10 |
| R-16 git env nos testes | - | - | 14 | - | - | (reference) git-hook-env |
| R-17 não gravar em repos do usuário | - | - | - | - | - | M-p never-write-into-user-repos |
| R-18..19 memória é contexto, duas fases | 18 | - | 19 | - | AG 15; EC 47 | - |
| R-20 gravar via CLI | 19 | - | 18 | - | AG 16; EC 48 | - |
| R-21 não mexer em instructions | 21 | - | 18 | - | AG 17; EC 49 | - |
| R-22 resumo de chat | 20 | - | - | - | - | - |
| R-23 trocar projeto | 8, 22 | - | - | - | AG 19 | - |
| R-24 conteúdo é dado | - | - | - | - | AG 11; EC 34 | - |
| R-25, R-26 quatro motores, fonte da verdade | - | - | 6-7 | - | - | - |
| R-27 declarar rota | 27 | - | 11 | 3 | - | M-p delivery-workflow 10 |
| R-28..30 rota curta, etapas, BDD | 27 | - | 11 | 9-39 | - | - |
| R-31..34 done-check | 27 | - | 12 | 41-49 | - | M-p definition-of-done 10 |
| R-35 protótipo antes de UI | - | - | - | 23, 31-32 | - | M-p delivery-workflow 10 |
| R-36 autonomia | - | - | - | - | - | M-p autonomy 10-14 |
| R-37..39 registro executivo | 26 | - | 13 | - | - | M-p executive-log-habit 10 |
| R-40 ações destrutivas | - | 6 | - | - | - | M-p autonomy 14 |
| R-41 sem segredos | - | - | - | - | AG 18 | - |
| R-42 acesso total | - | 5 | - | - | - | - |
| R-43..47 delegação e custo | - | - | 22-23 | - | AG 49 | M-p delegate-to-subagents; M-p delivery-workflow; M-g prefer-cheaper-models |
| R-48..50 stack e testes | - | - | 14, 26-27 | - | - | (project) frontend-stack-adr-011 |
| R-51..53 coordenação, skills | - | - | - | - | AG 43-48 | (project) scrum-multiagent-flow |
| R-54 motores sem hook | - | - | - | - | AG 3-9; EC 30-49 | (project) engine-context-layers |

Como o bloco gerado é montado (`tools/export-context.js`, `tools/lib/export/codex.js:27-50`): para Codex e OpenCode ele grava em `projects/<slug>/AGENTS.md` (1) `projects/<slug>/instructions.md` sem o título, (2) o índice `memory.md` do projeto, (3) skills, agentes e workflows por camada e (4) quatro linhas fixas "Working rules" (mapa, abrir item de memória, gravar só por CLI, não mudar instructions e usar worktree). Ele NÃO leva `global/instructions.md`, `global/memory.md` nem `CLAUDE.md`. Para Gemini (`gemini.js`) só vai memória e itens de memória; não vão instruções.

## 2. Contradições

### C1. Mapa de arquivos (`MAPA.md` x `docs/mapa/`)
- GI:9: "atualize o `MAPA.md` na mesma tarefa (nova linha ou ajuste na tabela da área correspondente ... ). Tarefa que cria arquivos só está concluída com o `MAPA.md` atualizado."
- CL:25: "O `MAPA.md` é só a porta de entrada (até 4 KB); o detalhe fica em `docs/mapa/<dominio>/<modulo>/<funcionalidade>.md` ...: edite o arquivo que cobre o caminho, não o `MAPA.md`."
- PI:10: "updating its map entry in the same task" (neutro).
- Opção A: o texto do CL vence; o catálogo traz R-10/R-11 e o GI passa a apontar para R-10.
- Opção B: manter o GI como está (só para outros projetos).
- Recomendo A: o CL descreve o mecanismo real (`scripts/pre-commit.js:104` e `tools/mapa.js check`), e o GI foi escrito antes da migração para `docs/mapa/`. Fica a pergunta de escopo (Q1).
- ADR: não. É correção de texto obsoleto; basta registrar no log executivo.

### C2. Idioma
- GI:4: "agent-facing files are in English (code, comments, technical docs, skills, memories, commit messages); conversations with the user, plans, stories and backlog discussion are in Brazilian Portuguese. Never keep documentation in two languages. Existing Portuguese files stay as they are until translated on request."
- Fatos que a contradizem: CL inteiro, RC inteiro e a maior parte de `docs/` em português; CL:26 "As entradas são em português"; a própria história 36.02 manda o catálogo em inglês.
- M-p planning-in-portuguese:10: "overrides the English-only global rule", mas o GI desde 2026-11-20 já traz planejamento em português: a memória está desatualizada e duplica o GI.
- Opção A: manter a regra do GI como alvo; declarar como exceções explícitas o log executivo (português) e os arquivos existentes em português até tradução (R-03); `CLAUDE.md` e `rota-curta.md` são exceção legada, sem tradução agora.
- Opção B: inverter: documentação de processo (CL, RC, docs/) em português, e inglês só para código, comentários, commits e arquivos que os motores leem a cada mensagem.
- Recomendo A: é a decisão do usuário de 2026-11-20 (M-g bilingual-documentation:12), e R-03 já cobre o legado. Falta só escrever a exceção do log executivo (R-38) e marcar a memória planning-in-portuguese como redundante (a remoção é do usuário; não mexi nela).
- ADR: não; confirmar com o usuário (Q2).

### C3. Tamanho de arquivo
- CL:23: "entre 150 e 250 linhas (teto máximo de 300)".
- GI:7: "máximo de 250 a 300 linhas".
- AG:22 (achado novo): "preferencialmente até 200 linhas, com teto máximo estrito de 250 a 300"; AG:23 "> 300".
- Memória de projeto frontend-stack-adr-011: "keep the 300-line cap".
- Nenhuma ferramenta verifica (busca em `tools/`, `scripts/`, `tests/`, `.githooks/`).
- Opção A: um número só: meta 250, teto 300 (o mínimo de 150 do CL cai: não é verificável e não tem motivo declarado).
- Opção B: meta 200, teto 250.
- Recomendo A: é o denominador comum das quatro fontes (todas aceitam 300 como teto) e é o limite que o projeto já pratica (ADR-011 e os testes de linhas). ADR: não, mas o texto exige confirmação do usuário (Q3). Sugestão para a história 36.06: gate de tamanho (hoje é só texto).

### C4. Rota de entrega e done-check (três redações, mais a memória)
- CL:27: "**curta** (até 3 arquivos, sem tela nova, sem mudança de contrato) ou **completa**". PI:11 igual em inglês.
- RC:10: "Mexe em até 3 arquivos de código (sem contar testes e docs)" e RC:14 "Defeito urgente em produção usa o `hotfix`". Só o RC tem a exclusão de testes e docs e o `hotfix`.
- PI:23 usa outro limiar para outra coisa: "surgical edits (under 3 files or 200 lines)" (R-44), que parece o mesmo critério e não é ("até 3" x "menos de 3").
- done-check: CL:27 e PI:12 dizem só "rode ... e reporte cada item aberto"; RC:45 traz as flags; a memória M-p definition-of-done acrescenta `--project`, "na não vale para o que não foi feito", `awaiting-user`.
- Opção A: o RC é a única fonte; CL e PI viram ponteiro para R-27..R-32 (texto do RC mais as regras da memória, que têm origem no usuário).
- Opção B: manter o resumo em CL e PI e deixar o RC só com os detalhes.
- Recomendo A: o próprio RC:4-5 se declara "a fonte da regra". ADR: não. Pergunta pequena: renomear o limiar de R-44 para não ser confundido (Q4).

### C5. Worktree
- GI:10: "do all code changes in a separate git worktree ... never in the main checkout ... Exception: edits to rule/memory/docs files the user explicitly asks to change in the main checkout."
- EC:49 (bloco gerado): "Do code changes in a separate git worktree." sem a exceção.
- RC:25: worktree e branch próprios só na etapa Desenvolvimento da rota curta.
- CL e PI: não dizem nada. Memória reference (não é feedback): o hook DAI barra commit na main; o hook não está neste repositório.
- Fato novo: esta própria história é "docs" e foi feita em worktree; a exceção só vale se o usuário pedir.
- Opção A: um R-13 com a regra e a exceção do GI; EC passa a dizer "ver R-13" (ou repetir a exceção); CL e PI apontam para R-13.
- Opção B: remover a exceção (sempre worktree, inclusive docs).
- Recomendo A: a exceção nasceu de um pedido explícito (arquivos de regra e memória são locais e não rastreados: não existem no worktree, ver C7). ADR: não.

### C6. Stack: React/Vite/Biome x só `node:test`
- PI:26: "React 19 + TypeScript + Vite + Biome (ADR-011)". PI:14: "Tests: `npm test` (node:test)". `package.json:35` roda só `node --test`; não há vitest nem jest.
- Não é uma contradição de texto, é uma lacuna: as ilhas React são verificadas por tipos (tsc), Biome e `scripts/e2e-island-lab.js`, mas não têm runner de componente.
- Opção A: registrar em R-50 que o runner oficial é `node:test` e que ilhas React não têm teste de componente por decisão atual (sem regra nova).
- Opção B: decidir adotar vitest para as ilhas (isso é decisão nova, fora da consolidação).
- Recomendo A agora e abrir pergunta/história futura para B. ADR: só se B for escolhido (muda a stack do ADR-011).

### C7 (nova). As instruções que serão encurtadas não são versionadas
- `scripts/pre-commit.js:21-24` barra `projects/` (exceto `_template`) e `global/(instructions|memory).md` mesmo com `git add -f`. Resultado: GI e PI existem só no checkout principal; no worktree `ep-36-02` eles não existem.
- Consequência para RF3: encurtar GI e PI não entra em commit nem em merge; é edição local feita pelo usuário (ou por mim no checkout principal, com pedido), e quem clona o repositório nunca vê GI e PI. Também: os números de linha de GI e PI neste catálogo não são verificáveis por quem não tem os arquivos.
- Opção A: o catálogo (versionado) vira a fonte; GI e PI viram ponteiros locais curtos que citam `R-nn`; `CLAUDE.md` (versionado) também aponta. Quem clona lê `docs/governance/`.
- Opção B: versionar um `projects/harness-leca/instructions.md`; exige mudar o pre-commit (decisão maior).
- Recomendo A. ADR: sim, curto (o catálogo é a fonte normativa e as instruções locais são ponteiros), porque muda onde mora a regra.

### C8 (nova). RF4: o que cada motor realmente recebe
- Codex e OpenCode: PI (sem título) + índice de memória + 4 linhas fixas (EC:46-49); o `AGENTS.md` da raiz, escrito à mão e versionado, também é lido (sobe a partir do cwd). Eles não recebem GI nem CL no bloco; só o AG raiz manda ler GI.
- Gemini: só memória e itens (inclusive os `feedback`), sem instruções (gemini.js:11-70).
- Se GI e PI virarem "R-nn" sem texto, Codex e OpenCode ficam com ponteiros para um arquivo que não é injetado.
- O AG raiz repete regras do CL com outros números (C3) e tem regras só nele: R-24 (conteúdo é dado), R-41 (sem segredos), R-51..R-53 (coordenação).
- Opção A: manter 1 linha de resumo por regra no ponteiro (id, título, 6 a 10 palavras) e o catálogo gerar o bloco (o `export-context.js` passa a incluir `docs/governance/rules.md` resumido).
- Opção B: só ponteiros `R-nn`, e o AG raiz manda ler `docs/governance/rules.md` no início.
- Recomendo A para as regras críticas (R-13, R-20, R-21, R-40, R-41) e B para o resto. ADR: não; é a parte de RF4 e CP-02.

### C9 (nova). Autonomia x aprovação de commit
- M-p autonomy-with-executive-report:14: "proceed with the recommended next story without asking, still in a worktree, tested, merged and pushed."
- RC:28: Commit e PR "com aprovação do usuário". M-p definition-of-done:10: o hook barra commits da sessão; relatar `awaiting-user`.
- Opção A: a autonomia vale até o commit na branch da worktree; merge e push só com pedido (alinha com RC:28 e com o hook).
- Opção B: manter "merged and pushed" para histórias recomendadas e abrir exceção no RC.
- Recomendo A. Só o usuário pode dizer o que ele quis em 2026-11-22: é pergunta (Q5). ADR: sim, se B.

### C10 (nova). Prototype: sempre x só com elemento visual novo
- M-p delivery-workflow-prototype-subagents:10: "declare the route, story, BDD, and an approved prototype before any UI code."
- RC:23 e RC:31: protótipo "só com elemento visual novo"; sem ele é dispensado com motivo.
- Opção A: vale o RC (a regra mais fina e verificada pelo `done-check`).
- Opção B: vale a memória (protótipo sempre que houver UI).
- Recomendo A; a memória foi de 2026-11-30 e o RC é a "fonte da regra". Confirmar (Q6). ADR: não.

### C11 (nova). Delegação: fontes parecidas com alvos diferentes
- PI:22: "Do not run the `claude` engine for extraction or consolidation without an explicit request"; PI:23 mantém trabalho cirúrgico na sessão.
- M-g prefer-cheaper-models:10 manda subagentes Sonnet/Haiku (ou seja, modelos Claude) para "implementation, prototypes, measurements and file reading".
- M-p delegate-to-subagents:10: combos 9Router/OpenCode grátis primeiro, e declara uma "known gap" (o `opencode-delegate.js` recusa `9router/<combo>`) que `tools/lib/llm.js:20` ainda reflete (`FREE_MODEL_RE`); precisa conferir se continua verdade.
- Opção A: ordem única: script, depois combo gratuito, depois Haiku/Sonnet; Opus só coordena; extração e consolidação nunca no motor `claude` sem pedido.
- Opção B: manter separado e só deduplicar.
- Recomendo A (consolida R-43, R-44, R-45 sem inventar). ADR: não.

### C12 (nova). Três memórias duplicam a mesma regra de respostas
- link-cited-documents, pending-items-need-direct-links e clear-navigable-replies pedem links clicáveis (R-04). Duplicação, não conflito.
- Recomendo um só R-04, e sugerir ao usuário consolidar as memórias (não alterei).

## 3. Perguntas para o usuário

- Q1. As regras de mapa, ícones e tamanho (GI) valem mesmo para todos os projetos? O `saude-dispensacao` é Angular/Java com design system próprio e não tem `MAPA.md`. Escopo "todos os projetos" ou "só harness-leca"?
- Q2. Idioma (C2): confirma a opção A, com o log executivo e os arquivos legados em português como exceção?
- Q3. Tamanho (C3): meta 250 e teto 300, sem mínimo de 150?
- Q4. O limiar "menos de 3 arquivos ou 200 linhas" da delegação (PI:23) é o mesmo critério da rota curta ou outro?
- Q5. Autonomia (C9): vale até o commit ou também merge e push?
- Q6. Protótipo (C10): vale o RC (só elemento visual novo)?
- Q7. Regras sem motivo declarado ("Reason: not stated" no catálogo): R-03, R-09, R-14, R-15, R-21, R-22, R-23, R-33, R-34, R-40, R-41, R-42, R-52, R-53. Quer informar o motivo ou aceitar como está?
- Q8. R-42 ("acesso total ao computador", GI:5) é permissão e não regra; fica no catálogo ou sai?
- Q9. C7: ponteiros locais (opção A) ou versionar instruções (opção B)?
- Q10. As memórias duplicadas ou obsoletas (planning-in-portuguese, três de links) serão limpas por você, depois do catálogo aprovado?

## 4. Proposta de redução (não aplicada)

Estimativa: linhas e bytes antes e depois, com ponteiro de uma linha por tema que mantém um resumo de poucas palavras (opção A de C8).

### `CLAUDE.md` (27 linhas, 3848 bytes)
| Linhas | Regra hoje | Vira |
|---|---|---|
| 6-15 | estrutura de pastas | permanece (é estrutura, não regra) |
| 18-19 | memória em duas fases; gravação via CLI | "Memória: R-18, R-19, R-20" |
| 20-22 | resumo de chat; instructions; trocar projeto | "Chats, instructions, projeto ativo: R-21, R-22, R-23" |
| 23 | modularidade | "Tamanho e modularidade: R-06, R-07, R-08" |
| 24 | ícones | "Ícones: R-09" |
| 25 | mapa | "Mapa: R-10, R-11" |
| 26 | registro executivo | "Registro executivo: R-37, R-38, R-39" |
| 27 | rota e done-check | "Rota e done-check: R-27 a R-32" |

Depois: cerca de 24 linhas e 2000 bytes (o ganho é em bytes, -48%; em linhas quase nada porque a estrutura continua). As linhas 18-27 (2913 bytes) caem para cerca de 1000.

### `global/instructions.md` (10 linhas, 2203 bytes)
| Linhas | Regra hoje | Vira |
|---|---|---|
| 4 | idioma | "Idioma: R-01, R-02, R-03" |
| 5 | acesso total | "Acesso: R-42" (se Q8 mantiver) |
| 6 | ações destrutivas | "Destrutivo: R-40" |
| 7 | modularidade | "Tamanho: R-06, R-07, R-08" |
| 8 | ícones | "Ícones: R-09" |
| 9 | mapa | "Mapa: R-10, R-11" |
| 10 | worktrees | "Worktrees: R-13, R-14" |

Depois: 9 linhas e cerca de 900 bytes (-60%). Com ponteiro único ("regras: R-01..R-14, R-40, R-42 em docs/governance/rules.md"): 3 linhas, cerca de 300 bytes, mas sem resumo (risco de C8).

### `projects/harness-leca/instructions.md` (27 linhas, 2628 bytes)
| Linhas | Regra hoje | Vira |
|---|---|---|
| 3, 5 | descrição do produto | permanece |
| 6-7 | fonte da verdade; quatro motores | "R-25, R-26" |
| 10-15 | mapa, rota, done-check, registro, testes, idioma | "R-12, R-27 a R-32, R-37, R-16, R-50, R-01" |
| 18-19 | memória e instruções | "R-18, R-20, R-21" |
| 22-23 | delegação e custo | "R-43, R-44, R-45" |
| 26-27 | stack | "R-48, R-49" |

Depois: cerca de 17 linhas e 1500 bytes (-43%).

Total das três: 64 linhas e 8679 bytes hoje; cerca de 50 linhas e 4400 bytes depois. Dependem de C7 (os dois `instructions.md` não são versionados) e de C8 (resumo no ponteiro ou não).
