# language: pt
# Historia: EP-21.09 (Layout automatico com ELK.js)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Organizar o fluxo com um clique

  @auto
  Cenario: CP-01 Todos os nos ganham posicao e nenhum se sobrepoe
    Dado um DAG de 50 nos
    Quando calculo o layout
    Entao ha uma posicao para cada no, na grade de 10, e nenhum retangulo de no cruza outro

  @auto
  Cenario: CP-02 O grafo nao muda
    Dado um fluxo qualquer
    Quando calculo o layout
    Entao o grafo (nos, arestas, params, grupos) continua identico ao de antes

  @auto
  Cenario: CP-03 Direcao
    Dado um DAG
    Quando organizo da esquerda para a direita e de cima para baixo
    Entao toda aresta vai para a direita no primeiro caso e para baixo no segundo

  @auto
  Cenario: CP-04 Ciclo, aresta solta, no sem ligacao e grafo vazio
    Dado fluxos com ciclo, com aresta para no inexistente, com nos soltos e vazio
    Quando calculo o layout
    Entao nenhum quebra e todos os nos existentes ganham posicao

  @auto
  Cenario: CP-05 Aplicar o layout e um unico passo de desfazer
    Dado um fluxo com historico
    Quando aplico as posicoes e desfaco uma vez
    Entao as posicoes antigas voltam, e aplicar posicoes iguais nao registra passo

  @auto
  Cenario: CP-06 Organizar pela barra
    Dado um fluxo aberto
    Quando escolho Organizar e uma direcao
    Entao os nos mudam de lugar, a vista se ajusta, e um Ctrl+Z desfaz tudo de uma vez

  @auto
  Cenario: CP-07 Fluxo sem coordenadas e organizado ao abrir
    Dado um fluxo gravado sem posicoes, como o de uma resposta de IA
    Quando o abro
    Entao os nos aparecem organizados, nao empilhados na origem

  @auto
  Cenario: CP-08 ELK so carrega sob demanda e fora da thread principal
    Dado o build do editor
    Quando abro um fluxo sem organizar
    Entao o motor do ELK nao foi baixado, e ao organizar ele roda em um Worker

  @manual
  Cenario: CP-09 Medicao
    Dado um fluxo de 200 nos
    Quando organizo
    Entao o tempo e o tamanho do chunk ficam registrados na historia