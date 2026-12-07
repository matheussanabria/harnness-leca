# language: pt
Funcionalidade: Largura visivel do jogo no vertical (EP-37.07)
  Para ver mais ou menos do jogo no corte vertical
  Como quem edita o recorte
  Quero controlar quanta largura da imagem aparece

  @auto
  Cenario: CP-01 A largura visivel entra no filtro
    Dado uma fonte 1920 x 1080 e view 0,6
    Quando o filtro de video e montado
    Entao o filtro recorta 60 por cento da largura, escala para 1080 de largura, centra na vertical numa tela 1080 x 1920 e a saida continua 1080 x 1920

  @auto
  Cenario: CP-02 Os extremos
    Dado view 1 e view 0,32
    Quando o filtro de video e montado
    Entao view 1 equivale ao Jogo inteiro de hoje e view 0,32 equivale ao Quadro de hoje, sem faixas

  @auto
  Cenario: CP-03 Sem view nada muda
    Dado um corte sem view e sem layout
    Quando o filtro de video e montado
    Entao o filtro e identico, caractere por caractere, ao de antes desta historia

  @auto
  Cenario: CP-04 A posicao anda sobre a folga
    Dado view 0,6 com cropX 0,5 e pontos de enquadramento
    Quando o filtro de video e montado
    Entao a posicao horizontal usa a folga de 40 por cento da imagem, e com view 1 cropX e cropKeys sao recusados ao salvar

  @auto
  Cenario: CP-05 Validacao ao salvar
    Dado destinos com view 0,2, view 1,2, view "0,6", view com layout e view num destino horizontal
    Quando a lista e salva
    Entao cada um e recusado com a mensagem do campo, e um destino com view 0,6 e salvo e lido de volta

  @auto
  Cenario: CP-06 O lote e o contrato video-edit levam view
    Dado um corte com TikTok em view 0,6 e um Reels sem view, dividido em partes
    Quando o plano do lote e montado e o edit e validado
    Entao cada saida e cada parte traz o view do seu destino, o edit com view 0,6 passa e o com 1,4 volta com invalid_view

  @auto
  Cenario: CP-07 Regras do editor
    Dado o modelo do editor
    Quando a pessoa digita 45 por cento, escolhe Quadro ou Jogo inteiro
    Entao o destino fica com view 0,45, depois sem view (Quadro) ou com view 1 (Jogo inteiro), e valores fora de 32 a 100 sao limitados

  @manual
  Cenario: CP-08 Controle no editor
    Dado o editor de um corte vertical aberto
    Quando a pessoa move o controle de largura visivel
    Entao a previa e o quadro sobre o video mudam de largura na hora, e abaixo de 100 por cento os pontos de enquadramento seguem disponiveis
