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
- Menu "...": `<details>` com três ações desabilitadas e rotuladas "(em breve)"; passam a funcionar na 22.06.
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
