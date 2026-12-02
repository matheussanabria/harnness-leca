# language: pt
# Historia: EP-37.03 (lado do servidor: varios destinos por corte, cada um com seu enquadramento)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Varios destinos por corte

  @auto
  Cenario: CP-02 Enquadramento por destino salvo
    Dado um corte com os destinos Reels (enquadramento 35%), TikTok e YouTube
    Quando a lista e salva e lida de novo
    Entao cada destino mantem o seu enquadramento, o rev continua protegendo o salvamento e uma lista invalida e recusada

  @auto
  Cenario: CP-02 O enquadramento chega ao render
    Dado um destino vertical com enquadramento
    Quando o pedido de render e montado
    Entao o filtro de recorte do ffmpeg usa o deslocamento escolhido e o contrato video-edit recusa valor fora de 0 a 1

  @auto
  Cenario: CP-03 Um arquivo por destino
    Dado um corte aceito com os destinos Reels e YouTube
    Quando o lote renderiza
    Entao saem dois arquivos, cada um no seu formato, em pastas diferentes, com o enquadramento so no vertical

  @auto
  Cenario: CP-05 Cortes antigos continuam iguais
    Dado um corte salvo antes desta historia, sem lista de destinos
    Quando a lista abre e o lote e planejado
    Entao ha uma unica saida com o nome de pasta de sempre

  @manual
  Cenario: CP-01 Moldura sobre o quadro do video
    Dado a tela do editor do card
    Quando a pessoa escolhe um destino vertical
    Entao o quadro mostra a moldura 9:16 (parte de interface, ainda nao feita)

  @manual
  Cenario: CP-04 Aviso de duracao por destino
    Dado um corte de 90 s e o destino TikTok
    Quando a aba mostra os limites
    Entao avisa que passa de 60 s (parte de interface, ainda nao feita)
