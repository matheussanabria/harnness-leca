# language: pt
# Historia: EP-26.15 (Dock lateral fixa do editor de carrosseis)
# Convencao: cenarios @auto terao o identificador CP-nn no titulo de um teste apos o aceite do prototipo.
Funcionalidade: Dock lateral do editor de carrosseis

  @manual
  Cenario: CP-01 Uma barra lateral reune Editar e Camadas
    Dado um carrossel aberto
    Entao existe uma unica barra lateral fixa com as secoes Slide, Elementos, Marca e Avisos

  @manual
  Cenario: CP-02 A largura e ajustada com o mouse
    Quando arrasto a alca da borda
    Entao a largura fica entre 280 e 560 px e mostra o valor enquanto arrasto

  @manual
  Cenario: CP-03 Recolher e expandir
    Quando recolho a dock
    Entao ela vira um trilho de 48 px com icones e o contador de avisos
    E ao expandir volta a largura anterior

  @manual
  Cenario: CP-04 O estado da dock persiste
    Dado largura, secoes abertas e estado recolhido definidos
    Quando recarrego a pagina
    Entao tudo continua como estava

  @manual
  Cenario: CP-05 Camada travada e telas pequenas
    Dado a camada titulo travada
    Entao ela nao se move, nao se esconde e nao se edita
    E abaixo de 900 px a dock vira gaveta inferior
