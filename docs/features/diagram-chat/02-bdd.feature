# language: pt
# Historia: EP-21.05 (Chat cria e edita diagramas Mermaid)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Chat do diagrama Mermaid com revisao da pessoa

  @auto
  Cenario: CP-01 A ponte legada continua igual para mapa mental, quadro e carrossel
    Dado os testes atuais da ponte do chat
    Quando a ponte e dividida em um modulo por tipo
    Entao todos continuam passando sem mudanca e a ponte generica fica abaixo de 150 linhas

  @auto
  Cenario: CP-02 Bloco diagram
    Dado uma resposta com blocos diagram em modo replace e append, com e sem cerca de codigo
    Quando extraio os blocos
    Entao o bloco sem modo e um diagrama completo (replace), o append e explicito, no maximo 3 blocos e um replace anula os anteriores

  @auto
  Cenario: CP-03 Regras do prompt
    Dado o chat aberto em um diagrama
    Quando envio a primeira mensagem e as seguintes
    Entao a primeira leva as regras (tipos, aspas nos rotulos, replace completo, append so para alguns tipos) e as seguintes um lembrete

  @auto
  Cenario: CP-04 Append so onde faz sentido
    Dado diagramas de todos os tipos
    Quando chega um bloco append
    Entao flowchart, sequencia, classes e ER crescem no fim; estados e gantt viram replace com aviso; cabecalho repetido e ignorado

  @auto
  Cenario: CP-05 Revisao antes de aplicar
    Dado uma resposta valida do chat
    Quando ela chega na ilha
    Entao a pessoa ve o antes e o depois linha a linha, a explicacao da IA e os avisos, e nada muda ate ela aceitar

  @auto
  Cenario: CP-06 Aceitar e descartar
    Dado uma revisao pendente
    Quando aceito, e depois desfaco com Ctrl+Z; ou descarto
    Entao aceitar e um unico passo de desfazer e descartar deixa o diagrama intacto

  @auto
  Cenario: CP-07 Reparo automatico uma vez por resposta
    Dado uma resposta com erro de sintaxe
    Quando ela chega na ilha
    Entao a ilha manda sozinha ao chat o erro e o texto enviado; a resposta corrigida aparece marcada como correcao com o erro original

  @auto
  Cenario: CP-08 Reparo que nao funciona
    Dado que a correcao tambem vem com erro
    Quando ela chega
    Entao aparece uma nota dizendo que a IA nao conseguiu e o diagrama aberto nao muda, sem novo pedido automatico

  @auto
  Cenario: CP-09 Outros tipos de board nao mudam
    Dado um mapa mental, um quadro ou um fluxo aberto
    Quando uso o chat
    Entao o comportamento e o de antes e o fluxo nao recebe regras de Mermaid

  @manual
  Cenario: CP-10 Fluxo real com um modelo de verdade
    Dado um ER aberto
    Quando peco um ER, peco para acrescentar uma entidade e forco um erro de sintaxe
    Entao vejo o antes e o depois, aceito e descarto, e vejo o reparo