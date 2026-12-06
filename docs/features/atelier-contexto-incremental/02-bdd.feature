# language: pt
# Historia: EP-15.09 (Contexto incremental na sessao retomada do Atelie)
Funcionalidade: Contexto incremental do Atelie

  @auto
  Cenario: CP-01 uma sessao nova
    Dado uma sessao nova
    Quando a pessoa envia um pedido
    Entao vai o contexto completo

  @auto
  Cenario: CP-02 uma sessao retomada sem mudanca
    Dado uma sessao retomada sem mudanca
    Quando envia outro pedido
    Entao vao so o aviso com hash e o pedido

  @auto
  Cenario: CP-03 uma tela alterada pelo canvas ou uma versao restaurada
    Dado uma tela alterada pelo canvas ou uma versao restaurada
    Quando envia
    Entao vao os arquivos alterados

  @auto
  Cenario: CP-04 uma sessao perdida ou desconhecida
    Dado uma sessao perdida ou desconhecida
    Quando envia
    Entao vai o contexto completo

  @auto
  Cenario: CP-05 uma tela citada ainda nao enviada inteira
    Dado uma tela citada ainda nao enviada inteira
    Quando envia
    Entao ela vai inteira

  @auto
  Cenario: CP-06 um loop com varios turnos na mesma sessao
    Dado um loop com varios turnos na mesma sessao
    Quando o segundo turno roda
    Entao a instrucao nao se repete

  @auto
  Cenario: CP-07 uma execucao que falhou antes da resposta
    Dado uma execucao que falhou antes da resposta
    Quando a pessoa reenvia
    Entao o contexto nao e considerado enviado
