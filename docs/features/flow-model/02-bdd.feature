# language: pt
# Historia: EP-21.07 (Modelo puro do Flow)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Modelo do fluxo flow@1

  @auto
  Cenario: CP-01 Catalogo de tipos como dados
    Dado o catalogo de tipos de no
    Quando listo os tipos
    Entao existem start, end, step, decision, agent, tool e note, cada um com portas, cor e icone FontAwesome

  @auto
  Cenario: CP-02 Fluxo valido
    Dado um fluxo com inicio, passo, decisao e fim ligados por portas existentes
    Quando valido
    Entao o resultado e valido e nao ha erros

  @auto
  Cenario: CP-03 Ids duplicados e aresta solta
    Dado um fluxo com dois nos de mesmo id e uma aresta para um no que nao existe
    Quando valido
    Entao recebo um erro de id duplicado e um de aresta solta, cada um com o id envolvido

  @auto
  Cenario: CP-04 Portas invalidas
    Dado uma aresta que sai de uma porta que o tipo nao tem, ou chega em um no sem portas de entrada
    Quando valido
    Entao recebo um erro de porta invalida

  @auto
  Cenario: CP-05 Ciclo conforme a finalidade
    Dado um fluxo com ciclo
    Quando valido com purpose "doc" e com purpose "executable"
    Entao em doc e valido e em executable recebo um erro de ciclo com os ids dos nos do ciclo

  @auto
  Cenario: CP-06 Limites
    Dado um fluxo com mais de 500 nos ou mais de 2000 arestas
    Quando valido
    Entao recebo um erro de limite excedido

  @auto
  Cenario: CP-07 Adicionar, renomear, parametrizar e mover
    Dado um fluxo vazio
    Quando adiciono um no, renomeio, defino um parametro e movo
    Entao cada comando devolve um fluxo novo e o original nao muda

  @auto
  Cenario: CP-08 Ligar respeita portas e finalidade
    Dado dois nos
    Quando ligo por portas validas, repito a ligacao, ligo um no a ele mesmo, ou fecho ciclo em um fluxo executable
    Entao so a primeira ligacao e criada e as outras sao recusadas com o motivo

  @auto
  Cenario: CP-09 Apagar no leva as arestas junto
    Dado um no com arestas de entrada e de saida
    Quando apago o no
    Entao as arestas ligadas a ele somem e a posicao dele tambem

  @auto
  Cenario: CP-10 Agrupar
    Dado varios nos
    Quando agrupo com um nome e depois desagrupo
    Entao os nos recebem e perdem o grupo, sem tocar nos demais

  @auto
  Cenario: CP-11 Desfazer e refazer
    Dado uma sequencia de comandos registrada no historico
    Quando desfaco e refaco
    Entao o fluxo volta aos estados anteriores e a um comando novo apaga o refazer

  @auto
  Cenario: CP-12 Ida e volta do adaptador React Flow
    Dado um fluxo com params, finalidade, grupo e viewport
    Quando converto para nos e arestas do React Flow e volto
    Entao recebo um fluxo igual, sem perder params

  @auto
  Cenario: CP-13 Modelo sem React Flow
    Dado os arquivos de features/flow
    Quando procuro imports de @xyflow/react
    Entao nao ha nenhum
