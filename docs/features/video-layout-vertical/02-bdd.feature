# language: pt
# Historia: EP-37.06 (Vertical com jogo inteiro e facecam pequena no canto)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Layout do video vertical e facecam pequena

  @auto
  Cenario: CP-01 Layout e facecam sao salvos e lidos de volta
    Dado um corte com destino TikTok, layout fit e facecam com retangulo, canto tr, tamanho 0,28, forma circle, borda 4 e cor #ffcc00
    Quando a lista e salva e lida de novo
    Entao o layout e a facecam continuam no destino

  @auto
  Cenario: CP-02 Combinacoes invalidas sao recusadas
    Dado layout desconhecido, retangulo fora da imagem ou menor que 0,05, canto desconhecido, tamanho fora de 0,15 a 0,4, forma desconhecida, borda fora de 0 a 8, cor que nao e #rrggbb, layout ou facecam em destino horizontal, ou cropX e cropKeys com layout fit
    Quando a lista e salva
    Entao cada caso e recusado com a mensagem do motivo

  @auto
  Cenario: CP-03 Sem layout e sem facecam nada muda
    Dado um corte sem layout e sem facecam, ou com layout frame
    Quando o filtro de video e montado
    Entao o filtro e identico ao de antes

  @auto
  Cenario: CP-04 Layout fit mostra a imagem inteira com faixas
    Dado um corte com layout fit
    Quando o pedido de render e preparado
    Entao o edit sai com fit contain e o filtro coloca a imagem na largura do vertical com faixas pretas

  @auto
  Cenario: CP-05 A facecam vira uma janela pequena no canto
    Dado um corte com facecam no canto tr e tamanho 0,28, em frame e em fit
    Quando o filtro de video e montado
    Entao o filtro recorta o retangulo da facecam, escala para 28 por cento da largura (302 px), poe a 24 px do canto superior direito e o resultado continua em 1080 x 1920

  @auto
  Cenario: CP-09 Moldura da janela
    Dado uma facecam com forma rounded, circle ou rect e borda de 4 px na cor #ffcc00
    Quando o filtro de video e montado
    Entao o filtro usa uma mascara com cantos de 12 por cento da largura, ou circular, desenha a borda na cor e na espessura pedidas, e sem borda (0) nao pinta nada

  @auto
  Cenario: CP-06 O lote leva layout e facecam de cada destino
    Dado um corte com Reels em fit com facecam e TikTok em frame sem facecam
    Quando o plano do lote e montado
    Entao cada saida traz o layout e a facecam do seu destino e o pedido de render os repassa, tambem nas partes de um corte dividido

  @auto
  Cenario: CP-07 O contrato video-edit valida a facecam
    Dado um edit com facecam valida e outro com tamanho 0,6
    Quando o edit e validado
    Entao o primeiro passa e o segundo volta com o codigo invalid_facecam

  @manual
  Cenario: CP-08 Escolha no editor
    Dado o editor de um corte aberto no modo vertical
    Quando a pessoa escolhe Jogo inteiro, liga Facecam pequena, arrasta o retangulo sobre a facecam e escolhe o canto
    Entao a pre-visualizacao mostra a composicao e o bloco de pontos de enquadramento fica desligado com o motivo
