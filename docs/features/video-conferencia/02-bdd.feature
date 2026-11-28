# language: pt
# Historia: EP-27.08 (Conferencia automatica do video)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Conferencia automatica do video

  @auto
  Cenario: CP-01 Duracao e proporcao
    Quando confiro um video pronto
    Entao duracao errada e imagem fora de 9:16 sao falhas

  @auto
  Cenario: CP-02 Volume e imagem parada
    Quando confiro um video pronto
    Entao volume longe do alvo e imagem parada pedem atencao

  @auto
  Cenario: CP-03 Legenda
    Quando confiro um video pronto
    Entao legenda fora da zona segura ou cortada na borda e falha

  @auto
  Cenario: CP-04 Relatorio
    Quando confiro um video pronto
    Entao cada falha aparece no relatorio com o motivo

  @auto
  Cenario: CP-05 Video bom
    Quando confiro um video pronto
    Entao relatorio, folha de contato e hash sao gerados

  @auto
  Cenario: CP-06 Problemas reais
    Quando confiro um video pronto
    Entao imagem parada e legenda baixa demais sao encontradas

  @auto
  Cenario: CP-07 Nada a conferir
    Quando confiro um video pronto
    Entao recebo um erro com codigo

  @auto
  Cenario: CP-08 Conferencia que nao roda
    Quando confiro um video pronto
    Entao o video e mantido e o erro aparece sem caminhos absolutos

  @auto
  Cenario: CP-09 Destaque dentro da zona segura
    Quando renderizo a linha mais larga em cada estilo de legenda
    Entao o texto e o destaque ficam dentro da zona segura
