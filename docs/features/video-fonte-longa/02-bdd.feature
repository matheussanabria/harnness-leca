# language: pt
# Historia: EP-28.02 (Fonte longa: transcricao retomavel e indice)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Fonte longa: transcricao retomavel e indice

  @auto
  Cenario: CP-01 Indice
    Quando uso a funcionalidade
    Entao frases terminam em pontuacao ou pausa longa e as pausas sao listadas

  @auto
  Cenario: CP-02 Arquivo parcial
    Quando uso a funcionalidade
    Entao so o que vem antes da ultima janela pronta e mantido

  @auto
  Cenario: CP-03 Retomada
    Quando uso a funcionalidade
    Entao uma falha retoma da ultima janela sem refazer

  @auto
  Cenario: CP-04 Sem retomada
    Quando uso a funcionalidade
    Entao outro modelo ou resume desligado refaz tudo

  @auto
  Cenario: CP-05 Motor real
    Quando uso a funcionalidade
    Entao o worker marca as janelas e pula as prontas
