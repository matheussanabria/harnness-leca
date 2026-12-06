# language: pt
# Historia: EP-31.11 (navegador ligado ao chat)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Navegador no chat

  @auto
  Cenario: CP-01 Desligado por padrao
    Entao os argumentos do motor nao trazem o navegador

  @auto
  Cenario: CP-02 Ligado entrega o servidor e libera so a consulta
    Entao o motor recebe o harness-browser e browser_step fica de fora da lista liberada

  @auto
  Cenario: CP-03 So o que pode enviar dados pede confirmacao
    Entao click, press e passos marcados como envio vao para o cartao de permissao

  @auto
  Cenario: CP-04 Leitura, restrito ou sem cartao nao recebem navegador

  @auto
  Cenario: CP-05 O navegador pode valer so para alguns agentes

  @auto
  Cenario: CP-06 O botao preserva o mcp.json e nao sobrescreve arquivo ilegivel

  @manual
  Cenario: CP-07 Pedir no chat uma consulta numa pagina publica
    Dado o navegador ligado e o engine host rodando
    Quando a pessoa pede para abrir uma pagina publica e trazer um dado
    Entao o chat responde com o dado e a evidencia fica no projeto

  @manual
  Cenario: CP-08 O botao nas configuracoes liga, desliga e avisa host parado
