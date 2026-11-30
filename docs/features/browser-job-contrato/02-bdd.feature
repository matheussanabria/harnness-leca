# language: pt
# Historia: EP-31.01 (contrato browser-job@1 e fila persistente de automacoes)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Contrato browser-job@1 e fila persistente

  @auto
  Cenario: CP-01 Aceitar um pedido de script valido
    Dado um pedido browser-job@1 em modo script com URL inicial, dominios permitidos e passos
    Quando valido o pedido
    Entao ele e aceito sem erros e volta normalizado com tempo limite e prioridade padrao

  @auto
  Cenario: CP-02 Recusar chave fora da lista permitida
    Quando o pedido ou um passo traz uma chave desconhecida
    Entao o erro unknown_key aponta o caminho da chave

  @auto
  Cenario: CP-03 Recusar URL fora dos dominios permitidos
    Quando a URL inicial ou um passo goto aponta para um dominio fora da lista
    Entao o erro domain_not_allowed aponta o caminho da URL

  @auto
  Cenario: CP-04 Recusar http fora da maquina local
    Quando a URL usa http num dominio publico
    Entao o erro insecure_url e devolvido, e http em 127.0.0.1 e aceito

  @auto
  Cenario: CP-05 Valor e segredo nunca juntos
    Quando um passo fill traz value e secret ao mesmo tempo, ou nenhum dos dois
    Entao o erro invalid_fill e devolvido

  @auto
  Cenario: CP-06 Modo interativo sem passos declarados
    Dado um pedido em modo interactive sem passos
    Quando valido o pedido
    Entao ele e aceito, e um passo enviado depois e validado pelas mesmas regras

  @auto
  Cenario: CP-07 Transicoes de estado
    Quando peco uma transicao nao permitida, ou mudo um estado final
    Entao a mudanca e recusada com invalid_transition

  @auto
  Cenario: CP-08 Interrupcao no reinicio sem repeticao automatica
    Dado uma execucao running que ja executou um passo submits
    Quando o host reinicia
    Entao ela fica interrupted, marcada como envio com resultado desconhecido, e nao volta para a fila

  @auto
  Cenario: CP-09 Eventos idempotentes e sem segredo
    Quando gravo eventos repetidos com o mesmo seq
    Entao eles nao duplicam, e o valor de um fill nunca aparece no evento gravado
