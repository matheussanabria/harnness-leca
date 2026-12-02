# Desenvolvimento: aba Projetos (EP-22.05)

## Decisões das cinco diferenças do protótipo (recomendações; a aceitação final é do usuário)
| # | Decisão | Onde está |
|---|---|---|
| 1 | 320 px com os mesmos cards; chips quebram linha; sem rolagem horizontal (só a tabela de dados, que fica em um contêiner próprio) | `css/projetos.css`; teste CP-10 mede a largura em 320 px |
| 2 | Até 3 tags e uma pílula "+N" no fim, com `title` e `aria-label` listando as demais | `projetos-view.js` (`renderTags`) |
| 3 | O item "Projetos" entra em `NAV_ITEMS` logo depois de "Início"; o menu lateral e o cabeçalho de reserva leem a mesma lista, então um acréscimo cobre os dois | `shared/app-header.js` |
| 4 | Primeira carga lenta de `GET /api/projects`: esqueleto de 6 linhas, busca e filtros desabilitados, `aria-busy` na lista | `renderSkeleton`, `render()` em `projetos.js` |
| 5 | Rodapé "Ver todos os projetos" do seletor volta e aponta para `/projetos` | `shared/project-picker-view.js`, `css/project-picker.css` |

## Escolhas que a história deixou em aberto
- Primeira visita (nada salvo, ou visão salva inválida): tabela no desktop; o modelo padrão é "cards", então `restoreState` corrige. Abaixo de 1024 px só cards, qualquer que seja a visão salva (a visão salva não é apagada).
- Ordenação: o `<select>` escolhe o campo (nome começa crescente; os demais, decrescente); o cabeçalho da tabela inverte a direção.
- Abaixo de 640 px os filtros ficam na gaveta (`<dialog>` modal, foco preso, Esc fecha, foco volta ao botão); a partir de 640 px ficam no painel. O tablet (768 px) segue o painel, com cards.
- Tags: mostra 12 e um botão "Mostrar todas (N)"; tag escolhida nunca some.
- Tag sem resultado: esmaecida, com `aria-disabled` e " (sem resultados)" para leitor de tela; continua no DOM.
- Atalho `/`: ouvinte na fase de captura, para focar a busca antes do seletor do cabeçalho (que usa a mesma tecla).
- Abrir: `projectSelection.configure(lista)`, `select(slug)` (grava o projeto ativo no servidor) e `location.assign("/?p=slug")`. Com `UNSAVED_CHANGES` nada muda e a página mostra a mensagem; a Home e o Escritório mantêm o diálogo próprio (guardUnsavedTransition), que não existe nesta página porque ela não edita nada.
- Menu "...": `<details>` com três ações; na 22.05 vinham desabilitadas e rotuladas "(em breve)", e na 22.06 passaram a funcionar (seção abaixo).
- Cores de categoria e de status ficam em `css/projetos.css`, não em `base.css`: o `base.css` é o layout da Home (`main` em duas colunas) e quebrava esta página.

## Acréscimos fora da lista da história (só somar)
- `ui/public/js/shared/screen-state-migrate.js`: linha `projetos` na lista de telas do cliente. Sem ela o cliente recusa a tela e nada é salvo (descoberto no teste de navegador).
- `tests/screen-registry.test.js`, `tests/screen-state-http.test.js`: contagem de telas de 18 para 19 e o id `projetos`.
- `ui/public/js/projetos-data.js`: arquivo a mais para separar rede, estado salvo e "Abrir" do `projetos.js` (que ficou com 205 linhas).

## Verificação manual no navegador (o que falta)
1. `/projetos` pelo menu lateral com os 25 reais: "Mostrando 25 de 25 projetos".
2. Pessoal e gtd, F5, e Abrir `meu-gtd`.
3. 768 px (cards e filtros no painel), 390 px (gaveta, "Ver N resultados") e 320 px (sem rolagem horizontal).
4. Só teclado: `/` foca a busca; setas na categoria; Tab percorre busca, categoria, tags, arquivados, limpar, lista.
5. Leitor de tela: o contador anuncia a mudança (CP-11, manual).
6. Cache frio: o esqueleto aparece enquanto `/api/projects` responde.
7. Tema claro: contraste dos selos de categoria e de status.

Capturas (Chrome, raiz temporária com 5 projetos): `evidence/projetos-1440.png`, `projetos-filtrados-1440.png`, `projetos-320.png`, `projetos-gaveta-320.png`. Faltam 768 e 390 px e os estados de erro e vazio total (cobertos por teste de marcação, não por captura).

# Desenvolvimento: classificar pela tela (EP-22.06)

Rota completa (tela nova de diálogo, CLI novo). BDD CP-12 a CP-21 em `02-bdd.feature`.

## Decisões
| # | Decisão | Onde está |
|---|---|---|
| 1 | Categoria em botões de opção nativos (`<input type="radio">`): setas e Espaço de graça, ícone e texto em cada opção (nunca só cor). "Sem categoria" é uma opção; salvar com ela grava `category: null` | `projetos-classify-view.js` |
| 2 | O rascunho é uma cópia: a lista só muda depois que o servidor aceita. Erro de validação (`field` `tags[n]` ou `category`) aparece junto ao campo; falha de rede, 403 ou 500 aparece no rodapé do diálogo com "Tentar de novo". Nada digitado se perde | `createSession` em `projetos-classify.js` |
| 3 | Tag digitada e ainda não confirmada entra no rascunho ao salvar (se for inválida, o erro aparece e nada é enviado) | `submit()` em `projetos-classify-ui.js` |
| 4 | Fixar e Arquivar gravam na hora, só com o campo que mudou; falha vira aviso da página | `quick()` em `projetos-classify-ui.js` |
| 5 | Depois de salvar: `applyMeta` troca os quatro campos na lista da página e `render()` refaz lista, contagens de faceta e aviso de metadados inválidos. O seletor do cabeçalho pede `/api/projects` de novo toda vez que abre, então já mostra o novo estado sem código extra (CP-14 e CP-20 conferem) | `onSaved` em `projetos.js` |
| 6 | Foco: ao fechar (Esc, Cancelar, Salvar) volta ao botão "..." do projeto, já repintado; se o projeto sumiu da lista (arquivado e oculto), vai à busca. Esc também fecha o menu "..." aberto | `focusTrigger`, `projetos.js` |
| 7 | Sugestões de tag: as já usadas por outros projetos, mais usadas primeiro, até 8, sem as já escolhidas. Sem LLM | `suggestionsFor` |
| 8 | CLI `seed`: só preenche categoria onde não há; projeto com `project-meta.json` inválido é pulado (nunca sobrescrito); `inbox` fica sem categoria por decisão; `--dry-run` vale mais que `--yes`. Tabela em `tools/lib/project-meta-seed.json` (spec 1.9 e decisões aceitas em 2026-11-26) | `tools/project-meta.js` |
| 9 | Visão geral: removidos `OV.query` e `SORT_FIELDS`. Sem tela de ordenação ou busca, o estado salvo só leva `page` e `pageSize`; `sortField` e `sortAsc` ficam como constantes (ordem do servidor). O campo `query` continua no registro de telas | `overview.js` |

## Acréscimos fora da lista da história (só somar)
- `ui/public/js/projetos-classify-ui.js` (controlador do diálogo) como terceiro arquivo, para `projetos-classify.js` ficar sem DOM e testável; `projetos.js` ficou com 231 linhas.
- `ui/public/js/shared/projetos-model.js`: `MAX_TAGS` e `MAX_TAG_LENGTH` agora exportados (o diálogo usa os mesmos limites do modelo).
- `tools/lib/project-meta-seed-plan.js`: plano puro do seed (`readTable`, `planSeed`, `formatPlan`).

## Projetos fora da tabela validada (não entram no seed)
`afiliacao-digital`, `ai-fluency-course` e `_pessoal`. `_pessoal` é pasta reservada (workspace pessoal) e não aparece na lista; os outros dois ficam "Sem categoria" até Matheus decidir (pelo diálogo ou acrescentando a `project-meta-seed.json`).

## Verificação manual no navegador (o que falta)
1. Classificar `meu-gtd` pelo menu "..." com os 25 reais; conferir `projects/meu-gtd/project-meta.json`.
2. Fixar `harness-leca`, abrir pelo seletor (Ctrl+K, grupo Fixados) e F5.
3. Só teclado: Tab chega ao "...", Enter abre, Esc fecha e devolve o foco; no diálogo, setas na categoria, Enter na tag, Tab até Salvar.
4. Diálogo em 1440, 390 e 320 px (sem rolagem horizontal em 320); capturas de 1440 e 320 em `evidence/` só se pedido.
5. Leitor de tela (CP-21, manual): erros do diálogo anunciados (`role="alert"`).
6. Servidor fora do ar durante o Salvar: o texto aparece, o digitado fica, "Tentar de novo" grava depois.

