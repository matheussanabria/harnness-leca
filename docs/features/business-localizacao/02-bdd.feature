# language: pt
Funcionalidade: Motor de localizacao (EP-38)

  @auto
  Cenario: CP-01 busca por area mostra origem e data
    Dado um scan concluido com lugares
    Quando a pessoa abre um lugar
    Entao ve a fonte, a data da coleta e a licenca de cada dado

  @auto
  Cenario: CP-02 falha no meio da busca preserva o que ja veio
    Dado um provedor que falha na terceira pagina
    Quando o scan termina
    Entao o estado e partially_completed e as paginas anteriores ficam salvas

  @auto
  Cenario: CP-03 reexecutar a mesma busca nao duplica lugares
    Dado um scan ja concluido
    Quando o mesmo scan roda de novo
    Entao nenhum lugar novo e criado

  @auto
  Cenario: CP-04 duplicidade vira sugestao e nunca uniao silenciosa
    Dado dois lugares com o mesmo telefone e nome parecido
    Quando a busca termina
    Entao aparece uma sugestao com a evidencia e nada e unido sem decisao

  @auto
  Cenario: CP-05 busca paga exige confirmacao do custo
    Dado um provedor com custo estimado
    Quando a pessoa inicia sem confirmar o valor
    Entao o servidor recusa com cost_confirmation_required e nenhum scan e criado

  @auto
  Cenario: CP-06 dado ausente e desconhecido e nao falso
    Dado um lugar sem telefone
    Quando o lugar e exibido
    Entao o telefone aparece como desconhecido

  @manual
  Cenario: CP-07 tela navegavel por teclado
    Dado a tela do motor aberta
    Quando a pessoa navega so por teclado
    Entao alcanca formulario, pinos, lista, detalhe e decisoes de duplicidade

  @auto
  Cenario: CP-08 a busca traz todos os negocios da regiao, sem escolher categoria
    Dado uma area com centro e raio
    Quando a pessoa busca
    Entao a consulta a fonte nao filtra por categoria e traz todo negocio com nome no raio

  @auto
  Cenario: CP-09 cada negocio e categorizado depois da busca
    Dado os negocios encontrados com suas etiquetas do mapa
    Quando o resultado e gravado
    Entao cada um recebe uma categoria e o que nao se encaixa fica em Outros

  @manual
  Cenario: CP-10 a pessoa filtra o resultado por categoria
    Dado um resultado com varias categorias
    Quando a pessoa escolhe uma categoria
    Entao mapa e lista mostram so ela e cada categoria exibe a contagem

  @auto
  Cenario: CP-11 com o Overture instalado a busca usa a fonte mais completa
    Dado o cliente do Overture instalado nesta maquina
    Quando a pessoa busca uma area
    Entao vem so os negocios dentro do raio com confianca suficiente e a fonte e creditada

  @manual
  Cenario: CP-12 a lista mostra categoria e endereco sem corte
    Dado um resultado com muitos negocios
    Quando a pessoa rola a lista
    Entao cada item mostra nome, categoria e endereco inteiros e nenhum ponto fica fora do mapa

  @auto
  Cenario: CP-13 o mapa de ruas passa pelo servidor e usa cache
    Dado um tile de mapa pedido pela tela
    Quando o servidor ja o tem em cache
    Entao responde sem chamar o provedor e, se o provedor cair, serve o tile guardado

  @manual
  Cenario: CP-14 a pessoa liga e desliga as ruas no mapa
    Dado um resultado com o mapa de ruas
    Quando a pessoa desmarca Mostrar ruas
    Entao o mapa volta a mostrar so os pontos e o credito acompanha

  @auto
  Cenario: CP-15 habitantes do raio vem do Censo 2022 por setor
    Dado os setores censitarios do estado baixados
    Quando a tela pede os dados demograficos do scan
    Entao recebe habitantes, domicilios e densidade, com setor cortado pela borda contado em parte

  @auto
  Cenario: CP-16 sem o arquivo do Censo a tela diz o que falta
    Dado nenhum estado baixado
    Quando a tela pede os dados demograficos
    Entao recebe available false com o motivo e nao um numero inventado

  @manual
  Cenario: CP-17 negocios por mil habitantes por categoria
    Dado um resultado com dados do Censo
    Quando a pessoa le o cartao Quem mora no raio
    Entao ve cada categoria com a contagem e a taxa por mil habitantes

  @manual
  Cenario: CP-18 o negocio escolhido no mapa fica destacado na lista
    Dado um resultado com muitos negocios
    Quando a pessoa clica num ponto do mapa
    Entao o item correspondente fica destacado e visivel na lista

  @auto
  Cenario: CP-19 o mapa aproxima, afasta e se move mantendo pontos e circulo na mesma escala
    Dado o mapa no zoom inicial
    Quando a pessoa aproxima, afasta ou arrasta o mapa
    Entao pontos, ruas e o circulo da busca andam juntos e o zoom tem limites

  @manual
  Cenario: CP-20 escolher na lista um negocio fora da vista centraliza o mapa nele
    Dado o mapa aproximado
    Quando a pessoa escolhe na lista um negocio fora da area visivel
    Entao o mapa se move para mostra-lo
