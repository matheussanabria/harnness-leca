# language: pt
# Historia: US-1796578552885-71142 (Importador de prototipo DC para prototipo nativo do Atelie)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Converter prototipo DC em prototipo nativo

  @auto
  Cenario: CP-01 Cliques de navegacao sao marcados antes de renderizar
    Dado um template DC com onClick de navegacao para uma tela
    Quando o template e preparado
    Entao o elemento ganha data-dc-nav com o id da tela

  @auto
  Cenario: CP-02 Estilo inline vira classe px do elemento
    Dado um elemento com style inline
    Quando a tela e convertida
    Entao o elemento ganha a classe px-pid e a regra vai para proto.css sem style inline

  @auto
  Cenario: CP-03 Regras do helmet por atributo de estilo sao aplicadas na regra
    Dado um helmet com seletor [style*="border-radius:12px"] e um elemento com esse raio
    Quando a regra do elemento e montada
    Entao a regra final traz o raio do helmet

  @auto
  Cenario: CP-04 Navegacao vira goto para tela existente
    Dado um elemento com data-dc-nav apontando para uma tela do protótipo
    Quando a tela e convertida
    Entao ele tem data-action goto e a tela alvo existe; alvo inexistente vira aviso

  @auto
  Cenario: CP-05 Atributos do runtime DC saem da tela
    Dado um DOM renderizado com data-dc-tpl, sc-host e sc-interp
    Quando a tela e convertida
    Entao nenhum atributo data-dc-*, wrapper sc-host ou script permanece

  @auto
  Cenario: CP-06 Imagem grande vira variavel de proto.css
    Dado um data URI acima do limite embutido
    Quando as classes sao montadas
    Entao proto.css recebe a variavel --asset-n e o HTML usa var(--asset-n)

  @auto
  Cenario: CP-07 Video vira poster com aviso
    Dado um video com poster
    Quando a tela e convertida
    Entao o video e trocado por um bloco com o poster e o relatorio avisa que o video nao foi levado

  @auto
  Cenario: CP-08 Protótipo de origem fica intacto
    Dado um protótipo DC de origem
    Quando o importador grava o nativo
    Entao proto.json, screens/, styles/ e head.html existem no destino e a origem nao muda

  @auto
  Cenario: CP-09 Destino existente e recusado
    Dado um protótipo de destino que ja existe
    Quando o importador roda sem --force
    Entao falha com mensagem clara e nada e gravado

  @manual
  Cenario: CP-10 Home importada e editavel no Atelie
    Dado a Home importada
    Quando a pessoa seleciona um elemento no Atelie
    Entao a selecao e a edicao funcionam sem erro de elemento nao encontrado
