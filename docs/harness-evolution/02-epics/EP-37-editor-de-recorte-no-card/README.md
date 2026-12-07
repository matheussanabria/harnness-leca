---
id: EP-37
titulo: "Editor de recorte no card: passos maiores, player, faixas, enquadramento e destinos"
prioridade: P1
status: planejado
depende: [EP-27, EP-28]
tags: [harness-evolution, epico, video, recortes, painel, ux]
---

# EP-37: Editor de recorte no card

[Voltar ao indice](../../00-index.md)

## Objetivo
Deixar a pessoa ajustar um recorte inteiro dentro do proprio card, sem sair da lista: ver o video, ouvir, mexer nas faixas, ler a transcricao, escolher o enquadramento de cada destino e gerar mais de um destino do mesmo corte.

## Por que existe
Retorno da pessoa em 2026-12-02, depois de avaliar os cortes sugeridos da live os-socios-genios no painel `/video`. O card de hoje so tem titulo, destino unico, motivo, ajuste de 1 s e botoes. O player, as faixas e a transcricao ficam em outra parte da tela, e a faixa de zoom so anda clicando na faixa de cima.

| # | Pedido da pessoa | Historia |
|---|---|---|
| 1 | Mais opcoes de avanco, como 5 e 10 segundos | 37.01 |
| 2 | Renderizar video, controles, faixas de execucao e transcricao no card do recorte | 37.02 |
| 3 | Recortar o frame no formato do destino, multisselecao de destino, abas por tipo de recorte | 37.03 |
| 4 | Controlar o recorte pelas faixas e avancar o "rolo" das faixas, hoje so clicando no rolo de cima | 37.04 |

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [37.01](37.01-passos-de-5-e-10-segundos.md) | Passos de 5 s e 10 s no ajuste de inicio e fim | P1 | EP-27.11 |
| [37.02](37.02-editor-dentro-do-card.md) | Player, controles, faixas e transcricao dentro do card | P1 | EP-27.11, 37.01 |
| [37.03](37.03-enquadramento-e-destinos.md) | Enquadramento no formato do destino, varios destinos e abas por tipo | P1 | 37.02 |
| [37.04](37.04-controle-pelas-faixas.md) | Arrastar inicio e fim nas faixas e andar a faixa de zoom | P1 | 37.02 |
| [37.05](37.05-enquadramento-no-tempo.md) | Enquadramento que muda ao longo do corte (pontos no tempo) | P1 | 37.03, 35.07 |
| [37.06](37.06-layouts-do-vertical.md) | Vertical com jogo inteiro e facecam pequena no canto | P1 | 37.03, 37.05 |
| [37.07](37.07-largura-visivel-do-vertical.md) | Controle da largura visivel do jogo no vertical | P1 | 37.05, 37.06 |
| [37.08](37.08-faixas-unificadas.md) | Faixas unificadas sob o video e linha de tempo arrastavel | P1 | 37.04, 37.05, 37.07 |
| [37.09](37.09-fundo-desfocado-e-simulacao.md) | Fundo desfocado nas faixas e simulacao no Instagram | P1 | 37.07, 37.08 |

Ordem sugerida: 37.01 (pequena, entrega ja), 37.02 (base das outras), depois 37.04 e 37.03.

## Decisao pendente da pessoa
Um corte com varios destinos pode ser (a) um item com uma lista de destinos, cada um com seu enquadramento, ou (b) um item por destino. O prototipo mostra a opcao (a). Ela muda o contrato `video-clips@1` (hoje `target` e um so) e o lote de render.

## Prototipo
[Prototipo navegavel](../../../features/video-editor-card/03-prototype.html), com os quatro pedidos juntos.

## Fora do epico
Edicao de legenda, cortes automaticos e a qualidade das sugestoes (EP-35).

## Criterio de pronto do epico
A pessoa ajusta, enquadra e gera um corte para dois destinos sem sair do card, e aprova cada historia em uso real.

## Riscos
- **Um player por card:** varios players abertos pesam; so o card aberto carrega o video.
- **Contrato e lote:** varios destinos mudam o contrato e o render; planejar migracao dos clips antigos.
- **Arquivos grandes:** `ClipItem.tsx` e a timeline ja sao grandes; dividir em componentes (limite de 300 linhas).
