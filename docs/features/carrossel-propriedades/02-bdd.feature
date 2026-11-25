# language: pt
# Historia: EP-26.16 (Propriedades de cada camada e alcas no slide)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Propriedades da camada do carrossel

  @auto
  Cenario: CP-01 O estilo vira CSS so na camada escolhida
    Dado um slide com titulo e texto
    Quando defino X, Y, rotacao, largura, tamanho, peso, cor e opacidade do titulo
    Entao o titulo recebe esses valores e os outros slides nao mudam
    E ao limpar os campos o slide volta exatamente ao desenho anterior

  @auto
  Cenario: CP-02 Valores invalidos sao limpos
    Dado um estilo com numero fora do limite, cor que nao e hexadecimal e fonte fora da lista
    Entao os numeros ficam dentro dos limites e o resto e descartado

  @auto
  Cenario: CP-03 Camada travada nao muda
    Dado a camada texto travada
    Entao o estilo dela nao muda e voltar ao automatico nao a altera

  @auto
  Cenario: CP-04 Elementos extras tambem tem estilo
    Dado um botao CTA com fundo e cantos
    Entao o estilo aparece no botao, some junto com ele e chaves de camadas inexistentes sao limpas ao carregar

  @auto
  Cenario: CP-05 Topo e rodape tambem aceitam estilo
    Dado um slide sem nenhum estilo
    Entao o desenho e identico ao de antes, e topo e rodape aceitam deslocamento e opacidade

  @auto
  Cenario: CP-06 No navegador, campos, moldura e alcas
    Dado o titulo selecionado na dock
    Quando digito X, Y, tamanho e cor, arrasto a alca de mover e uma alca lateral
    Entao o slide muda, os campos acompanham, tudo continua depois de recarregar e a camada travada fica sem alcas

  @manual
  Cenario: CP-07 Uso real
    Dado um carrossel real
    Quando ajusto posicao, tamanho e tipografia das camadas
    Entao a pessoa confere o PNG e da o aceite