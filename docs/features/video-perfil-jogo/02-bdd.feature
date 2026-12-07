# language: pt
# Historia: EP-35.06 (Perfil de jogo no pedido de sugestao)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Perfil de jogo na sugestao de recortes

  @auto
  Cenario: CP-01 Sem jogo o pedido nao muda
    Dado um trecho e nenhum jogo escolhido
    Quando a sugestao monta o pedido
    Entao o texto e identico ao de antes da historia

  @auto
  Cenario: CP-02 Com jogo o pedido traz catalogo e regras
    Dado o jogo gta-vi escolhido
    Quando a sugestao monta o pedido
    Entao o pedido traz o catalogo de gatilhos, as regras editoriais e pede categoria e as seis notas

  @auto
  Cenario: CP-03 Lista de jogos
    Dado a pasta de conhecimento com o perfil gta-vi
    Quando a janela pede a lista de jogos
    Entao a resposta traz id e nome de cada perfil e nenhum caminho de arquivo

  @auto
  Cenario: CP-04 Jogo desconhecido
    Dado um pedido de sugestao com um jogo que nao tem perfil
    Quando o servidor valida o corpo
    Entao responde 400 invalid_field e nada entra na fila

  @auto
  Cenario: CP-05 O servidor calcula o Content Score
    Dado uma resposta do modelo com as seis notas e uma nota pronta diferente
    Quando a resposta e lida
    Entao o score e a soma das notas vezes os pesos, com uma casa decimal, e a nota pronta e ignorada

  @auto
  Cenario: CP-06 Teto do impacto visual
    Dado uma resposta com impacto visual 9
    Quando a resposta e lida
    Entao o impacto visual conta como 6 e o corte leva VALIDACAO VISUAL NECESSARIA

  @auto
  Cenario: CP-07 Prioridade pela nota
    Dado scores de 8.2, 6.4, 4.3 e 3.6
    Quando a prioridade e calculada
    Entao saem P0, P1, P2 e P3

  @auto
  Cenario: CP-08 Resposta incompleta e descartada
    Dado uma resposta sem uma das seis notas ou com categoria fora do catalogo
    Quando a resposta e lida
    Entao o corte e descartado

  @auto
  Cenario: CP-09 Categoria gravada no corte
    Dado uma resposta valida com categoria 3.2
    Quando a resposta e lida
    Entao o corte guarda a categoria e a prioridade junto do score

  @manual
  Cenario: CP-10 Seletor Jogo na janela
    Dado a janela Sugerir recortes aberta
    Quando a pessoa escolhe GTA VI
    Entao o aviso de pedido maior aparece e o pedido segue com o jogo; com Nenhum nada muda
