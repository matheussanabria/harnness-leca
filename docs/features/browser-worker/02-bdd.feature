# language: pt
# Historia: EP-31.02 (executor de automacoes no engine host)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Executor de automacoes de navegador

  @auto
  Cenario: CP-01 Executar um pedido de script ate o fim
    Dado uma pagina local com formulario e resultado
    Quando crio um pedido que preenche, clica, espera, extrai e tira screenshot
    Entao a execucao termina succeeded com o texto extraido e o screenshot na pasta da execucao

  @auto
  Cenario: CP-02 Prioridade na fila
    Dado o limite de uma execucao por vez e dois pedidos na fila
    Quando um deles tem prioridade alta
    Entao ele roda primeiro

  @auto
  Cenario: CP-03 Tempo limite
    Quando um passo espera um texto que nunca aparece alem do tempo do pedido
    Entao a execucao termina failed com timeout e o contexto e fechado

  @auto
  Cenario: CP-04 Cancelamento
    Quando cancelo uma execucao em andamento
    Entao ela termina cancelled e o contexto e fechado

  @auto
  Cenario: CP-05 Navegacao bloqueada fora dos dominios
    Quando a pagina leva a um dominio fora da lista permitida
    Entao a execucao falha com domain_blocked

  @auto
  Cenario: CP-06 Segredo sem cofre
    Quando um passo fill usa secret
    Entao a execucao para em requires_input com secret_unavailable

  @auto
  Cenario: CP-07 API do host
    Quando crio, listo, consulto, leio eventos e cancelo pelo host
    Entao o pedido invalido recebe 400 com os erros, e os demais respondem com o estado da fila

  @auto
  Cenario: CP-08 Dreno e reinicio forcado
    Dado uma execucao em andamento
    Quando o host drena, ela conta como ativa; e ao forcar, termina interrupted

  @auto
  Cenario: CP-09 Sem navegador instalado
    Quando nenhum navegador pode ser aberto
    Entao a execucao falha com browser_unavailable e o host continua respondendo

  @auto
  Cenario: CP-10 Retrato da pagina cercado
    Quando um passo snapshot roda
    Entao o texto volta entre marcas com nonce e origem e os refs funcionam nos passos seguintes

  @auto
  Cenario: CP-11 Retrato de pagina que nunca fica quieta
    Quando um passo snapshot roda numa pagina cujo conteudo embutido muda sem parar
    Entao o passo volta com o retrato e os refs em poucos segundos, sem ficar pendurado ate o tempo do job

  @auto
  Cenario: CP-12 Frame sem documento nao trava a checagem de desafios
    Quando um passo roda numa pagina com um iframe de terceiro que o guard recusou
    Entao a checagem de CAPTCHA e login responde sem esperar esse frame e um CAPTCHA visivel ainda para o job
