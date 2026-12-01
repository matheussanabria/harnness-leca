# language: pt
# Historia: EP-31.05 (servidor MCP harness-browser e modo interativo)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Servidor MCP harness-browser e sessoes interativas

  @auto
  Cenario: CP-01 Ferramentas listadas
    Quando um cliente MCP inicializa o servidor e pede a lista de ferramentas
    Entao recebe as 8 ferramentas browser_* com esquema de entrada

  @auto
  Cenario: CP-02 Sessao interativa ate o fim
    Dado uma pagina local com formulario
    Quando o agente inicia uma sessao interativa, pede o retrato, preenche pelo ref, clica e finaliza
    Entao a execucao termina succeeded com o texto extraido e os passos no historico

  @auto
  Cenario: CP-03 Passo que falha nao derruba a sessao
    Quando um passo mira um alvo que nao existe
    Entao o agente recebe o erro do passo e o passo seguinte funciona na mesma pagina

  @auto
  Cenario: CP-04 Passos de uma sessao sao feitos um por vez
    Quando dois passos chegam juntos para a mesma execucao
    Entao o segundo recebe busy

  @auto
  Cenario: CP-05 Sessao ociosa expira
    Quando passa o tempo ocioso sem nenhum passo
    Entao a execucao termina failed com idle_timeout e o contexto e fechado

  @auto
  Cenario: CP-06 Dominio bloqueado encerra a sessao
    Quando um passo leva a um dominio fora da lista
    Entao a execucao termina failed com domain_blocked

  @auto
  Cenario: CP-07 Passo invalido e recusado antes de rodar
    Quando o agente manda um passo fora do contrato
    Entao recebe invalid_step com os erros e nada roda

  @auto
  Cenario: CP-08 Configuracao para os quatro motores
    Quando peco a configuracao de claude, codex, gemini e opencode
    Entao cada uma aponta para o mesmo servidor com o motor certo, e um motor desconhecido e recusado

  @auto
  Cenario: CP-09 Host fora do ar
    Quando o host nao responde
    Entao a ferramenta devolve host_unavailable como erro da ferramenta, sem travar

  @auto
  Cenario: CP-10 Sessoes interativas contam no limite e no dreno
    Dado uma sessao interativa aberta
    Entao ela aparece entre as execucoes ativas, e forcar o reinicio a deixa interrupted
