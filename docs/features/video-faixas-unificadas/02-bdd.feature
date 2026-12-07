# language: pt
Funcionalidade: Faixas unificadas e arrastaveis do editor (EP-37.08)
  Para posicionar e enquadrar o recorte sem rolar a tela
  Como quem edita o recorte
  Quero uma linha de tempo unica, arrastavel, logo abaixo do video

  @auto
  Cenario: CP-01 Mover um ponto de enquadramento no tempo
    Dado um corte de 60 s com pontos aos 5 s e 20 s
    Quando o ponto de 5 s e levado para 12 s, para 70 s, para -3 s e para 20 s
    Entao ele vai para 12 s, depois para o fim do corte, depois para 0, e sobre o ponto de 20 s nao anda; a lista fica em ordem de tempo e a posicao do ponto nao muda

  @auto
  Cenario: CP-02 Andar a janela pela Faixa geral
    Dado uma janela de zoom de 60 s num video de 9 horas
    Quando o retangulo escuro e arrastado para a esquerda do inicio e para alem do fim
    Entao a janela para no inicio e no fim do video, sem mudar a largura

  @auto
  Cenario: CP-03 Tempo sob o ponteiro
    Dado a faixa verde com uma janela e uma largura em pixels
    Quando a linha branca ou uma linha laranja e levada ate um pixel
    Entao o tempo e o da janela proporcional ao pixel, limitado a janela

  @manual
  Cenario: CP-04 Linha branca arrasta e o fundo nao move a janela
    Dado o editor aberto com o video parado
    Quando a pessoa arrasta a linha branca e depois arrasta o fundo da faixa verde e gira a roda do mouse
    Entao o video busca o tempo da linha branca, o arrasto do fundo nao move a janela e a roda anda a janela

  @manual
  Cenario: CP-05 Pontos laranja na faixa verde
    Dado um corte com dois pontos de enquadramento
    Quando a pessoa pressiona uma linha laranja e desliza
    Entao o tempo do ponto muda ao soltar, a previa e o quadro sobre o video seguem, e nao ha mais uma faixa de pontos separada

  @manual
  Cenario: CP-06 Ordem da tela
    Dado o editor de um corte vertical
    Quando a tela e aberta
    Entao a ordem e video com controles, Faixa geral, botoes de meia janela, faixa verde, lista de pontos, layout e previa

  @manual
  Cenario: CP-07 Retangulo escuro da Faixa geral
    Dado o editor aberto
    Quando a pessoa arrasta o retangulo escuro da Faixa geral
    Entao a faixa verde anda junto e o clique fora do retangulo continua centrando a janela

  @manual
  Cenario: CP-08 Transcricao e tela cheia
    Dado o editor aberto
    Quando a pessoa minimiza a transcricao e aperta Tela cheia na previa
    Entao o video ocupa a largura toda, a previa abre em tela cheia e Esc volta

  @manual
  Cenario: CP-09 Campo de porcentagem
    Dado um ponto com posicao 100 por cento
    Quando o campo e mostrado e a pessoa digita 5 e depois 50
    Entao o campo mostra 100, 5 e 50 inteiros, sem corte
