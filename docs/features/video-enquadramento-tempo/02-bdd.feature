# language: pt
# Historia: EP-37.05 (Enquadramento que muda ao longo do corte)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Pontos de enquadramento no tempo

  @auto
  Cenario: CP-01 Pontos validos sao salvos e lidos de volta
    Dado um corte com destino TikTok e pontos em 5 s (0,38) e 30 s (0,5)
    Quando a lista e salva e lida de novo
    Entao os pontos continuam no destino, na mesma ordem

  @auto
  Cenario: CP-02 Pontos invalidos sao recusados
    Dado pontos fora de ordem, com tempo repetido, fora da duracao do corte, com x fora de 0 a 1, mais de 8, ou em destino horizontal
    Quando a lista e salva
    Entao cada caso e recusado com a mensagem do motivo

  @auto
  Cenario: CP-03 Sem pontos nada muda
    Dado um corte sem pontos
    Quando o filtro de video e montado
    Entao o filtro e identico ao de antes

  @auto
  Cenario: CP-04 A posicao muda no tempo do ponto, sem salto
    Dado pontos em 5 s (1) e 30 s (0,5) e cropX inicial 0
    Quando a posicao e calculada em 0 s, 5 s, 5,2 s, 5,4 s, 20 s, 30,4 s
    Entao vale 0, 0, 0,5, 1, 1 e 0,5

  @auto
  Cenario: CP-05 O lote leva os pontos de cada destino
    Dado um corte com Reels e TikTok, cada um com os seus pontos
    Quando o plano do lote e montado
    Entao cada saida traz os pontos do seu destino e o pedido de render os repassa

  @auto
  Cenario: CP-06 Partes recebem os pontos recontados
    Dado um corte de 170 s com ponto em 70 s (1) dividido em 3 partes para o TikTok
    Quando o plano do lote e montado
    Entao a parte 1 nao tem pontos, a parte 2 comeca em 1 e a parte 3 comeca em 1, com o tempo contado do inicio de cada parte

  @auto
  Cenario: CP-07 O contrato video-edit valida os pontos
    Dado um edit com cropKeys validos e outro com cropKeys invalidos
    Quando o edit e validado
    Entao o primeiro passa e o segundo volta com o codigo invalid_crop_keys

  @manual
  Cenario: CP-08 Controles no editor do card
    Dado o editor de um corte aberto
    Quando a pessoa adiciona um ponto no player, escolhe Facecam e remove outro ponto
    Entao a lista de pontos e o quadro da pre-visualizacao acompanham
