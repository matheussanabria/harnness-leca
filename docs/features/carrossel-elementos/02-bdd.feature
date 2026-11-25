# language: pt
# Historia: EP-26.10 (Elementos do slide e camadas)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Elementos do slide e camadas

  @auto
  Cenario: CP-01 Com o padrao, todo slide sai igual ao de antes
    Dados os tres roteiros de referencia
    Entao classe e HTML de cada slide sao iguais aos gravados antes da mudanca

  @auto
  Cenario: CP-02 Qualquer elemento vai para qualquer posicao
    Dado o @ a esquerda do topo e o progresso em barra a direita
    Entao o topo mostra o @ e a barra preenchida conforme o slide, e o rodape aceita data, paginacao 1/7 e marca

  @auto
  Cenario: CP-03 Textos de deslizar editaveis e padrao nao gravado
    Dado o texto "Deslize" e o texto final escolhidos
    Entao o rodape usa esses textos com o HTML escapado, e a configuracao padrao nao fica no documento

  @auto
  Cenario: CP-04 Camadas escondem e reordenam so naquele slide
    Quando escondo o topo e a linha do slide 2 e subo o titulo
    Entao so o slide 2 muda, o estado volta na recarga e, sem nada escondido nem reordenado, nada fica gravado

  @auto
  Cenario: CP-05 No navegador, barra no topo, camadas e recarga
    Quando ponho o progresso em barra no topo, escondo a linha e subo o titulo
    Entao isso aparece no slide e continua depois de recarregar, sem mexer nos outros slides

  @manual
  Cenario: CP-06 Uso real
    Dado um carrossel real
    Quando personalizo topo, rodape e camadas
    Entao a pessoa confere o PNG e da o aceite
