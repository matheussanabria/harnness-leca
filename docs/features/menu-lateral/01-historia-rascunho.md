# Rascunho de história: menu lateral (EP-22, antes da 22.05)

**Estado:** aprovada pelo Matheus em 2026-11-28, com as recomendações da tabela de decisões (o nome do arquivo ficou o do rascunho). Ainda não está no índice da evolução nem no ledger.
**Dono:** `claude/navegacao` (escopo do épico). **Depende de:** 22.04.
**Protótipo:** `menu-lateral` (versão 2), em `projects/harness-leca/design/prototypes/menu-lateral/` (não versionado).

## História
Como Matheus, quero os menus do Harness em uma barra lateral recolhível, para ganhar a altura do cabeçalho (cerca de 144 px, pelo protótipo) e alcançar painéis, ações da tela e motores do mesmo lugar em qualquer largura.

## Requisitos
- RF1. Barra lateral esquerda com marca, projeto ativo, **Painéis** (os itens de `NAV_ITEMS`), **Nesta tela** (o que hoje fica no slot `right` do cabeçalho), **Conversar** em destaque e motores no rodapé.
- RF2. Recolhível a uma faixa de ícones; o estado fica salvo no navegador.
- RF3. Larguras: acima de 1099 px barra completa; de 761 a 1099 px faixa de ícones com o menu completo por cima; até 760 px barra superior e gaveta; altura até 500 px (celular deitado) faixa lateral. 320 px é a largura mínima.
- RF4. O botão do projeto ativo abre o seletor da 22.04 (`mountProjectPicker`).
- RF5. O Escritório mantém o cabeçalho próprio nesta entrega.
- RF6. Uma página por vez; o cabeçalho atual continua como reserva até a página passar nos testes.
- Não funcionais: só teclado, foco visível, foco preso e `Esc` na gaveta, alvos de 44 px no toque, sem rolagem horizontal em 320 px, `prefers-reduced-motion`, ícones FontAwesome, arquivos abaixo de 300 linhas.

**Fora de escopo:** barra inferior configurável (fase 2), item "Projetos" (entra com a 22.05), Escritório.

## Critérios de aceite
- [ ] As páginas com `data-app-header`, exceto o Escritório, usam a barra lateral sem perder nenhuma ação do cabeçalho.
- [ ] Recolher persiste após F5.
- [ ] 1440, 768, 390 e 320 px sem rolagem horizontal; gaveta operável só com teclado.
- [ ] Testes focados, testes em navegador, `npm run check` e mapa.

## Decisões (aprovadas em 2026-11-28, conforme as recomendações)
| # | Pergunta | Recomendação |
|---|---|---|
| 1 | Aprova as telas do protótipo (barra, tablet, celular, 320 px)? | Sim |
| 2 | Nas telas sem lista de projeto (Visão geral, Diário, Consumo, Catálogo, Deploy, Recursos), o botão do projeto aparece? O que acontece ao escolher? | Aparece em todas; escolher leva ao Início naquele projeto. Isso também faz o `Ctrl+K` valer em qualquer tela, como a 22.04 descreve |
| 3 | No celular a gaveta abre pela esquerda (este protótipo) ou pela direita (o de projetos)? | Esquerda |

Já resolvidas: responsável (EP-22), barra inferior (fase 2), Escritório (fora desta entrega).
