# Protótipo: aba Projetos (EP-22.05)

**Estado:** preparado para aprovação; a 22.05 vem depois do menu lateral na ordem do épico.
Protótipo `navegacao-de-projetos` (versão 2), telas `projetos`, `projetos-filtrados`, `projetos-cards`, `estados` e `mobile`.

## Cobertura conferida (pelo HTML das telas)
Tabela com `aria-sort`, categoria em `radiogroup`, contador em região viva, "Mostrar arquivados", "Limpar filtros" na tela filtrada, menu de ações por projeto, revisões, e os estados carregando, vazio por filtro, erro, vazio total e metadado inválido.

## Diferenças para a história (aguardam decisão)
| # | Ponto | Recomendação |
|---|---|---|
| 1 | O protótipo vai até 390 px; o critério é 320 px | Mesmos cards, chips quebrando linha |
| 2 | Os exemplos têm até 3 tags; o "+N" da RF5 não está desenhado | Pílula "+N" ao fim da lista de tags |
| 3 | O item "Projetos" foi desenhado no menu do cabeçalho; com o menu lateral antes, ele vai para a barra | Entrar na barra como nono painel |
| 4 | A primeira carga de `GET /api/projects` leva alguns segundos com o cache frio | Esqueleto já desenhado em `estados` |
| 5 | O rodapé "Ver todos os projetos" do seletor foi escondido na 22.04 | Voltar nesta história, apontando para `/projetos` |
