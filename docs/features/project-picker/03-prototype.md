# Protótipo: seletor de projeto pesquisável (EP-22.04)

Protótipo existente no Ateliê do projeto harness-leca: **Navegação de projetos** (versão 2), em `projects/harness-leca/design/prototypes/navegacao-de-projetos/` (não versionado). Componente de referência: `hl.project-picker`.

## Telas que valem para esta história

| Tela | O que mostra |
|---|---|
| `seletor` | Painel aberto: chips de categoria, Fixados, Recentes, Todos (25), rodapé "Ver todos os projetos" |
| `seletor-busca` | Busca "tre": lista única "Resultados", trecho em destaque, contador em região viva |
| `estados` | "Seletor: sem resultado" com "Limpar busca" |
| `mobile` | Seletor em tela cheia (390 px) |

## Diferenças entre o protótipo e a história (aguardam decisão do usuário)

| # | Ponto | Proposta |
|---|---|---|
| 1 | RF5 pede Salvar, Descartar e Cancelar quando há alteração pendente, e não há tela. O registro de `unsaved-changes.js` guarda só `id` e `label`: não existe como salvar a partir do seletor. | Oferecer **Descartar e trocar** e **Cancelar**, listando os bloqueadores; "Salvar" fica fora (exigiria ampliar o contrato da 04.05 e cada editor). |
| 2 | RF6: faltam as telas de carregando e de erro do próprio seletor (só há as da aba). A primeira chamada de `GET /api/projects` leva de 5 a 7 s com o cache frio. | Abrir na hora com a lista do `<select>` atual (modo reduzido do RF8) e completar categorias e fixados quando a API responder; erro mostra "Tentar de novo" sem fechar o painel. |
| 3 | RF3: "Ver todos os projetos" leva a `/projetos`, que só existe na 22.05. | Esconder o rodapé até a 22.05. |
| 4 | O critério de 320 px é posterior ao protótipo, que vai até 390 px. | Mesmo desenho em tela cheia; chips quebram linha; sem rolagem horizontal. |
| 5 | RF8: o modo reduzido não tem tela. | Mesmo painel sem chips e sem Fixados e Recentes; busca por nome. |

## Requisitos de aprovação

1. As quatro telas acima são o desenho do seletor.
2. As cinco propostas da tabela são aceitas ou corrigidas.

## Decisão (2026-11-26)

O usuário aprovou o protótipo e as propostas 1 a 5. Correção posterior do item 1: a premissa estava errada. As duas telas já trocam de projeto com o diálogo compartilhado (`unsaved-dialog.js`), que oferece **Salvar** quando a página sabe salvar, além de Descartar e Cancelar. O seletor repassa a escolha para essa troca, então o RF5 vale como escrito na história. Aguarda a confirmação do usuário.
