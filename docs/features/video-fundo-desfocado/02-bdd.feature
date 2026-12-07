# language: pt
Funcionalidade: Fundo desfocado e simulacao no Instagram (EP-37.09)
  Para o corte nao ter faixas pretas e para ve-lo como sera publicado
  Como quem edita o recorte
  Quero o video desfocado ao fundo e uma simulacao do Reels

  @auto
  Cenario: CP-01 Fundo desfocado no render
    Dado um corte com largura visivel de 60 por cento ou em Jogo inteiro
    Quando o filtro de video e montado e um render real e feito
    Entao as faixas mostram a imagem ampliada e desfocada, nao preto, e sem faixas o filtro e o de antes

  @auto
  Cenario: CP-02 Geometria do fundo na previa
    Dado a parte visivel do video
    Quando o fundo e calculado
    Entao e o meio dessa parte na proporcao da tela

  @manual
  Cenario: CP-03 Simulacao no Instagram
    Dado o editor de um corte vertical
    Quando a pessoa aperta "Simular no Instagram", clica no reel e aperta Esc
    Entao a pagina de Reels cobre a tela com o reel sem distorcer, o video toca dentro do corte e Esc volta ao editor

  @manual
  Cenario: CP-04 Previa com fundo desfocado
    Dado um corte com faixas
    Quando a previa e mostrada
    Entao as faixas mostram o video desfocado
