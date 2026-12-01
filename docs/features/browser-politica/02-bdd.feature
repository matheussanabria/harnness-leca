# language: pt
# Historia: EP-31.06 (politica de dominios, instrucoes da pagina e parada em login/CAPTCHA)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Limites da automacao de navegador

  @auto
  Cenario: CP-01 Pedido dentro da politica roda
    Dado uma pagina local de fixture numa porta que nao e do Harness
    Quando o agente pede uma execucao com o dominio na lista
    Entao ela termina succeeded

  @auto
  Cenario: CP-02 Portas do Harness sao recusadas
    Quando o agente pede a interface do Harness, o host de motores ou o 9Router
    Entao o pedido e recusado com policy_blocked e o caminho do erro

  @auto
  Cenario: CP-03 Rede privada so com liberacao do operador
    Quando o pedido aponta para um endereco privado ou para um nome que resolve para ele
    Entao e recusado com policy_blocked
    E com o endereco liberado na politica o pedido e aceito

  @auto
  Cenario: CP-04 Politica ilegivel bloqueia
    Dado um arquivo de politica invalido
    Quando o agente pede uma execucao
    Entao o pedido e recusado com policy_unavailable

  @auto
  Cenario: CP-05 Redirecionamento nao carrega o destino
    Dado uma pagina permitida que redireciona para fora da lista
    Quando o passo navega para ela
    Entao o servidor de destino nao recebe pedido
    E a execucao termina failed com domain_blocked

  @auto
  Cenario: CP-06 Janela nova segue a mesma regra
    Quando um clique abre uma janela nova para fora da lista
    Entao o destino nao carrega e a execucao termina failed com domain_blocked

  @auto
  Cenario: CP-07 Quadro de fora nao entra no conteudo
    Dado uma pagina com um quadro de dominio fora da lista
    Quando o agente pede o retrato e um extract
    Entao o texto do quadro nao aparece

  @auto
  Cenario: CP-08 Texto da pagina chega cercado
    Quando o agente recebe extract, resultado, eventos ou erro de passo
    Entao o texto vindo da pagina esta entre marcas com nonce e origem

  @auto
  Cenario: CP-09 Marca forjada nao fecha a cerca
    Dado uma pagina que escreve uma marca de fim de conteudo e uma ordem ao agente
    Quando o agente pede o retrato
    Entao a ordem continua dentro da cerca com o nonce da chamada

  @auto
  Cenario: CP-10 Pagina de login para a execucao
    Quando a navegacao chega a um formulario com campo de senha
    E o proximo passo nao e um preenchimento permitido
    Entao a execucao termina em requires_input com login_required e captura de tela

  @auto
  Cenario: CP-11 CAPTCHA para a execucao
    Quando a pagina mostra um quadro de desafio conhecido
    Entao a execucao termina em requires_input com captcha_detected e nenhum passo seguinte roda

  @auto
  Cenario: CP-12 Autenticacao HTTP para a execucao
    Quando a navegacao principal responde 401 ou 407
    Entao a execucao termina em requires_input com auth_challenge

  @auto
  Cenario: CP-13 Senha em texto aberto e recusada
    Quando um fill com value mira um campo de senha fora de localhost
    Entao a execucao termina em requires_input com password_value_refused
    E o valor nao aparece no historico

  @auto
  Cenario: CP-14 Recusas ficam no historico
    Quando uma navegacao e bloqueada ou a execucao para por desafio
    Entao o historico traz o codigo e o endereco, sem valores digitados
