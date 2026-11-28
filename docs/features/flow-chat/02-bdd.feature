# language: pt
# Historia: EP-21.10 (Chat cria e edita fluxos)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Chat do Flow com revisao da pessoa

  @auto
  Cenario: CP-01 Bloco flow
    Dado uma resposta com blocos flow
    Quando extraio os blocos
    Entao sem modo vale merge, replace precisa ser explicito e anula os anteriores

  @auto
  Cenario: CP-02 Regras na aba Diagramas
    Dado um fluxo aberto na aba Diagramas
    Quando envio uma mensagem
    Entao o chat recebe as regras e o grafo sem posicoes, e um diagrama Mermaid segue com as regras dele

  @auto
  Cenario: CP-03 Merge nao apaga
    Dado um fluxo com parametros e posicoes
    Quando aplico um merge
    Entao nos entram e mudam por id, nada e apagado e parametros e posicoes ficam

  @auto
  Cenario: CP-04 Remover e inserir no meio
    Dado um merge com remove
    Quando ele apaga um no ou uma ligacao
    Entao so o listado some, junto com as ligacoes do no apagado

  @auto
  Cenario: CP-05 Replace e caminhos da decisao
    Dado um replace
    Quando aplico
    Entao o fluxo e trocado, ids mantidos guardam parametros e ligacao de decisao precisa de sim ou nao

  @auto
  Cenario: CP-06 Respostas invalidas
    Dado JSON quebrado, tipo desconhecido, id repetido ou no novo sem tipo
    Quando leio o bloco
    Entao recebo a lista de problemas e nada e aplicado

  @auto
  Cenario: CP-07 Revisao
    Dado uma resposta valida
    Quando preparo a revisao
    Entao vejo as mudancas, e aresta solta ou ciclo em fluxo executavel viram problema

  @auto
  Cenario: CP-08 Mensagem de reparo
    Dado uma resposta invalida
    Quando monto o reparo
    Entao a mensagem leva os problemas e o bloco enviado

  @manual
  Cenario: CP-09 Fluxo real com um modelo
    Dado um fluxo aberto
    Quando peco um pipeline de agentes e depois um passo extra
    Entao vejo as mudancas, aceito e vejo o desenho organizado
