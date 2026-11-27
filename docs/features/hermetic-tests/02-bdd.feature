# language: pt
# Correcao (rota curta): testes que dependiam do ambiente da maquina e navegador que ficava aberto.
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Suite de testes independente da maquina

  @auto
  Cenario: CP-01 Validador da sonda nao deixa navegador aberto
    Dado que a carga da pagina do validador falha
    Quando o validador e criado
    Entao o erro chega a quem chamou e o navegador aberto e fechado, sem travar a suite

  @auto
  Cenario: CP-02 Modo watch do ambiente nao vaza para o teste
    Dado um terminal iniciado por um processo em node --watch
    Quando os testes do aviso de modo watch rodam
    Entao cada caso usa o proprio ambiente e passa

  @auto
  Cenario: CP-03 OpenCode real na maquina nao muda o resultado
    Dado um opencode respondendo na porta padrao
    Quando o teste da senha errada roda
    Entao ele usa um endereco padrao ficticio e recebe a mensagem sobre a senha
