# language: pt
# Historia: EP-35.04 (Titulo gancho junto com cada corte)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Titulo gancho dos cortes sugeridos

  @auto
  Cenario: CP-01 Pedido com regra e exemplos
    Dado os titulos que a pessoa aprova em um arquivo de configuracao
    Quando a sugestao monta o pedido
    Entao o pedido define o titulo gancho de ate 80 caracteres e traz os exemplos do arquivo

  @auto
  Cenario: CP-02 Titulo editado segue para o nome do arquivo
    Dado a pessoa editando o titulo de um corte
    Quando salva
    Entao o novo titulo e o usado no nome da pasta do corte renderizado

  @auto
  Cenario: CP-03 Nome proprio que a fala nao diz
    Dado um titulo com um nome proprio que nao esta na fala
    Quando a resposta do modelo e lida
    Entao o corte fica marcado para revisao e o titulo nao e reescrito
