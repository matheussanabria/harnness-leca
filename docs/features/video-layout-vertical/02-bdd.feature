# language: pt
# Historia: EP-37.06 (Layouts do vertical)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Layout do video vertical

  @auto
  Cenario: CP-01 Layout e retangulo da facecam sao salvos e lidos de volta
    Dado um corte com destino TikTok, layout facecam e o retangulo da facecam
    Quando a lista e salva e lida de novo
    Entao o layout e o retangulo continuam no destino

  @auto
  Cenario: CP-02 Combinacoes invalidas sao recusadas
    Dado layout facecam sem retangulo, retangulo fora da imagem ou menor que 0,05, layout desconhecido, layout em destino horizontal, ou cropX e cropKeys com layout fit ou facecam
    Quando a lista e salva
    Entao cada caso e recusado com a mensagem do motivo

  @auto
  Cenario: CP-03 Sem layout nada muda
    Dado um corte sem layout, ou com layout frame
    Quando o filtro de video e montado
    Entao o filtro e identico ao de antes

  @auto
  Cenario: CP-04 Layout fit mostra a imagem inteira com faixas
    Dado um corte com layout fit
    Quando o pedido de render e preparado
    Entao o edit sai com fit contain e o filtro coloca a imagem na largura do vertical com faixas pretas

  @auto
  Cenario: CP-05 Layout facecam monta facecam em cima e jogo embaixo
    Dado um corte com layout facecam e o retangulo da facecam
    Quando o filtro de video e montado
    Entao o filtro recorta o retangulo para o alto (1080 x 1000), coloca o jogo na largura inteira (1080 x 608) abaixo e preenche o resto com o jogo desfocado, em 1080 x 1920

  @auto
  Cenario: CP-06 O lote leva layout e retangulo de cada destino
    Dado um corte com Reels em facecam e TikTok em frame
    Quando o plano do lote e montado
    Entao cada saida traz o layout do seu destino e o pedido de render os repassa, tambem nas partes de um corte dividido

  @auto
  Cenario: CP-07 O contrato video-edit valida layout e facecam
    Dado um edit com layout facecam e retangulo valido e outro com layout facecam sem retangulo
    Quando o edit e validado
    Entao o primeiro passa e o segundo volta com o codigo invalid_layout

  @manual
  Cenario: CP-08 Escolha do layout no editor
    Dado o editor de um corte aberto no modo vertical
    Quando a pessoa escolhe Facecam e jogo e arrasta o retangulo sobre a facecam
    Entao a pre-visualizacao mostra a composicao e o bloco de pontos de enquadramento fica desligado com o motivo
