# language: pt
# Historia: EP-26.01 (Editor de carrosseis no Canvas)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Editor de carrosseis

  @auto
  Cenario: CP-01 O servidor aceita o kind carousel e recusa outro formato
    Dado um projeto
    Quando crio um board kind "carousel" com schema "carousel@1" e slides
    Entao ele e salvo com rev 1
    E um update com schema diferente ou sem slides responde INVALID_SCHEMA

  @auto
  Cenario: CP-02 Um roteiro do MVP vira um carrossel normalizado
    Dado o JSON "carrossel-1-apresentacao" do MVP
    Quando ele e normalizado
    Entao a capa, os blocos, as etiquetas, o icone e as cores de destaque se mantem
    E "*palavra*" vira um destaque

  @auto
  Cenario: CP-03 Texto simples com --- vira slides
    Dado um texto com tres blocos separados por ---
    Quando importo
    Entao o primeiro e capa, o ultimo e chamada final e a primeira linha de cada bloco vira titulo

  @auto
  Cenario: CP-04 HTML perigoso nunca chega ao slide
    Dado um titulo com script, onerror e estilo com url
    Quando o slide e desenhado
    Entao so b, u, i, br e span de destaque ou de cor sobrevivem

  @auto
  Cenario: CP-05 O slide desenhado segue o modelo e o tema
    Dado o carrossel 2 com o modelo "ia" e fundo alternado
    Quando desenho os slides 1 e 4
    Entao o slide 1 e escuro, o 4 e claro e usa destaqueClaro
    E o rodape mostra "04/10" e "ARRASTA" ate o ultimo, que mostra "SALVE"

  @auto
  Cenario: CP-06 Comandos de slide e historico
    Dado um carrossel com tres slides
    Quando adiciono, duplico, movo e apago
    Entao a ordem e a esperada e desfazer volta cada passo

  @auto
  Cenario: CP-07 Resposta do chat com bloco carrossel
    Dado um carrossel aberto
    Quando a resposta traz <carrossel mode="slides"> com JSON em cerca de codigo
    Entao os slides sao trocados, a marca e mantida e um JSON invalido e ignorado com aviso

  @auto
  Cenario: CP-08 O zip leva os PNGs e o JSON
    Dado dois arquivos
    Quando gero o zip
    Entao o arquivo tem assinatura PK, os dois nomes e CRC corretos

  @auto
  Cenario: CP-09 Fiacao da aba, do endereco e do launcher
    Dado o shell do Harness
    Entao existe a view canvas-carousel, o endereco /carrosseis e o card "Carrosseis" no manifesto

  @auto
  Cenario: CP-10 Navegador real: criar, editar, recarregar e exportar
    Dado o servidor e o Chrome reais
    Quando crio um carrossel, importo o roteiro 1, edito o titulo e recarrego
    Entao o texto editado continua la
    E o PNG do slide 1 tem 2160 x 2880 px

  @manual
  Cenario: CP-11 Comparacao visual com o gabarito do MVP
    Dado os roteiros 1 e 2 importados
    Quando baixo todos em zip
    Entao os PNGs batem com os do MVP a olho (textos, cores, fontes e icones)
