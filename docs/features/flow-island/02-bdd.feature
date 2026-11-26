# language: pt
# Historia: EP-21.08 (Ilha Flow com React Flow)
# Convencao: cenarios @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js; @manual sao conferidos no navegador.
Funcionalidade: Editor visual de fluxos na aba Diagramas

  @auto
  Cenario: CP-01 Fluxo entra no catalogo da aba Diagramas
    Dado a aba Diagramas do Design
    Quando abro o menu Novo
    Entao ha a opcao Fluxo com o icone fa-route e ela cria um board do tipo flow

  @auto
  Cenario: CP-02 Paleta cria o no
    Dado um fluxo aberto
    Quando arrasto um tipo da paleta para o quadro, ou clico nele
    Entao o no aparece na posicao solta, selecionado, com o rotulo padrao do tipo

  @auto
  Cenario: CP-03 Ligar por portas
    Dado dois nos com portas compativeis
    Quando arrasto da porta de saida de um para a porta de entrada do outro
    Entao a ligacao e criada

  @auto
  Cenario: CP-04 Ligacao invalida e recusada com aviso
    Dado uma ligacao que repete portas, liga o no a ele mesmo ou chega em no sem entrada
    Quando solto a ligacao
    Entao nada e criado e um aviso diz o motivo

  @auto
  Cenario: CP-05 Painel de propriedades
    Dado um no selecionado
    Quando edito rotulo, tipo, grupo e parametros chave e valor
    Entao o no muda no quadro e o parametro vazio e removido

  @auto
  Cenario: CP-06 Atalhos
    Dado um no selecionado
    Quando uso Delete, Ctrl+Z, Ctrl+Y, Ctrl+D e as setas
    Entao apaga (com as ligacoes), desfaz, refaz, duplica e move

  @auto
  Cenario: CP-07 Finalidade e ciclos
    Dado um fluxo com ciclo
    Quando troco a finalidade para executavel
    Entao os nos do ciclo ficam em vermelho e novas ligacoes que fechem ciclo sao recusadas

  @auto
  Cenario: CP-08 Autosave e conflito
    Dado um fluxo aberto
    Quando edito e espero, ou outra aba salva uma revisao mais nova
    Entao o fluxo e salvo com a revisao e o conflito mostra a faixa Manter a minha

  @auto
  Cenario: CP-09 Exportar
    Dado um fluxo desenhado
    Quando exporto
    Entao recebo SVG, PNG e JSON nomeados pelo titulo

  @manual
  Cenario: CP-10 Montar um fluxo de 10 nos com decisao
    Dado um fluxo vazio
    Quando monto 10 nos com uma decisao, recarrego, desfaco, tento ligar portas incompativeis e exporto
    Entao tudo se comporta como descrito nos cenarios acima
