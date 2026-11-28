# Protótipo: menu lateral

Protótipo `menu-lateral` (versão 2), em `projects/harness-leca/design/prototypes/menu-lateral/` (não versionado). Telas aprovadas pelo usuário em 2026-11-28, com as recomendações da história. A tela `b320` (barra inferior) é da fase 2 e `hoje` é só referência.

## Diferenças entre o que foi construído e o protótipo ou a história (aguardam olhar do usuário)

| # | Ponto | O que foi feito |
|---|---|---|
| 1 | Faixa de ícones: o protótipo põe o botão de expandir flutuando sobre a borda, com 28 px. | O botão fica abaixo da marca, com 44 px, para valer no toque. |
| 2 | Faixa de ícones: no protótipo as dicas aparecem em um balão próprio. | Dica nativa do navegador (`title`); um balão seria cortado pela área que rola. |
| 3 | RF1 pede Conversar em destaque, mas só o Início tem essa ação. | Conversar aparece só onde a página oferece a ação (Início). Não foi criado um Conversar novo nas outras telas. |
| 4 | A decisão 2 lista Recursos entre as telas sem lista de projeto, mas a tela já tem seletor de escopo próprio com `Ctrl+K` (EP-25.05). | O `Ctrl+K` continua do seletor da tela. O botão da barra (e a tecla `/`) abre o seletor do projeto ativo, que leva ao Início. |
| 5 | Conversar no protótipo é o último item da lista. | Igual, mas fixo no pé da lista quando ela rola. |
| 6 | A lista de painéis do protótipo traz "Recursos". | Usados os itens de `NAV_ITEMS`, como pede o RF1 (inclui Conversas, criado depois do protótipo). |
| 7 | A barra completa tira 248 px da largura. O editor de diagramas se ajusta pela própria largura: em 1600 px fica com 740 px (antes 988) e leva o desenho para baixo; em 1440 px fica com 580 px (antes 828). | Decidido em 2026-11-28: nessa tela o menu começa recolhido (CP-19). Medição anterior: recolher o menu devolve o lado a lado em 1600 px e em 1440 px (924 e 764 px). O teste do painel passou a usar 1850 px. |

## Evidências

Capturas em `evidence/`, geradas pelos testes em navegador sobre um diretório temporário (`HARNESS_CAPTURE_DIR`).
