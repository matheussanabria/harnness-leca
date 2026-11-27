# language: pt
# Correcao: o done-check nao achava os dossies deste repositorio.
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Gate de entrega pelo identificador do plano

  @auto
  Cenario: CP-01 Dossie achado pelo identificador do plano
    Dado um dossie cujo campo story e EP-21.05
    Quando o gate avalia uma historia ligada a esse identificador
    Entao as etapas do dossie sao conferidas, e um dossie sem o campo story nao pertence a ninguem

  @auto
  Cenario: CP-02 Pasta de dossies informada na chamada
    Dado um projeto sem repositorio configurado
    Quando rodo o done-check pelo identificador do plano com --dossiers
    Entao o gate le os dossies dessa pasta, e sem ela diz onde procurou

  @auto
  Cenario: CP-03 Erros claros
    Dado uma pasta inexistente ou um identificador ligado a duas historias
    Quando rodo o comando
    Entao recebo o motivo e nada e alterado
