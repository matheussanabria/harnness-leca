# language: pt
# Historias: EP-37.02 (editor dentro do card) e EP-37.04 (controle pelas faixas). Os cenarios de 37.01 e 37.03 entram quando forem implementadas.
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js (o titulo traz a historia, ex.: "CP-02 (37.04)").
Funcionalidade: Editor de recorte dentro do card

  @manual
  Cenario: CP-01 [37.02] Card aberto mostra o editor
    Dado a lista de recortes
    Quando a pessoa abre um card
    Entao ve o video, os controles, as faixas e a transcricao do recorte nele

  @auto
  Cenario: CP-02 [37.02] Um card aberto por vez
    Dado um card aberto
    Quando abre outro
    Entao o primeiro fecha e so um video fica carregado

  @auto
  Cenario: CP-03 [37.02] Transcricao do trecho
    Dado a transcricao de uma live
    Quando o card abre
    Entao as palavras do recorte aparecem realcadas, com um pouco de contexto ao redor, e a palavra falada agora se destaca

  @auto
  Cenario: CP-01 [37.04] Arrastar a alca
    Dado a faixa de zoom do card
    Quando a pessoa arrasta a alca do fim
    Entao o fim do recorte acompanha o ponteiro, sem cruzar o inicio nem sair do video

  @auto
  Cenario: CP-02 [37.04] Andar a janela
    Dado a faixa de zoom
    Quando a pessoa avanca ou volta meia janela
    Entao a janela anda sem clicar na faixa de cima e para nos limites do video

  @auto
  Cenario: CP-03 [37.04] Teclado nas alcas
    Dado uma alca em foco
    Quando usa a seta
    Entao o limite se move 1 s, e 10 s com Shift

  @auto
  Cenario: CP-04 [37.04] Centralizar
    Dado a janela longe do recorte
    Quando clica em centralizar
    Entao a janela volta a mostrar o recorte no meio

  @manual
  Cenario: CP-05 [37.04] Fundo e roda do mouse no navegador real
    Dado a faixa de zoom do card em uma live real
    Quando a pessoa arrasta o fundo ou usa a roda do mouse
    Entao a janela anda e o vídeo do card acompanha o clique
