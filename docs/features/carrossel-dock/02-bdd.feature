# language: pt
# Historia: EP-26.15 (Dock lateral fixa do editor de carrosseis)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Prototipo aprovado pelo usuario em 2026-11-25.
Funcionalidade: Dock lateral do editor de carrosseis

  @auto
  Cenario: CP-01 Uma barra lateral reune Editar e Camadas
    Dado um carrossel aberto
    Entao existe uma unica barra lateral fixa com as secoes Slide, Elementos, Marca e Avisos

  @auto
  Cenario: CP-02 A largura e ajustada com o mouse
    Quando arrasto a alca da borda
    Entao a largura fica entre 280 e 560 px e mostra o valor enquanto arrasto

  @auto
  Cenario: CP-03 Recolher e expandir
    Quando recolho a dock
    Entao ela vira um trilho de 48 px com icones e o contador de avisos
    E ao expandir volta a largura anterior

  @auto
  Cenario: CP-04 O estado da dock persiste
    Dado largura, secoes abertas e estado recolhido definidos
    Quando recarrego a pagina
    Entao tudo continua como estava

  @auto
  Cenario: CP-05 Camada travada e telas pequenas
    Dado a camada titulo travada
    Entao ela nao se move, nao se esconde e nao se edita (coberto pelo CP-02 da 26.14, agora dentro da dock)
    E abaixo de 900 px a dock vira gaveta inferior

  @manual
  Cenario: CP-06 Uso real
    Dado um carrossel real
    Quando uso a dock para editar slides, camadas, elementos e marca
    Entao a pessoa confere e da o aceite
