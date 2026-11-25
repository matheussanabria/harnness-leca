# language: pt
# Historia: EP-26.14 (Inspetor de camadas no estilo do Atelie)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Origem: os 6 cenarios do chat do OpenCode (docs/features/carrossel-inspetor), reescritos para o que foi entregue.
Funcionalidade: Inspetor de camadas do carrossel

  @auto
  Cenario: CP-01 A lista de camadas segue a ordem do desenho
    Dado um slide com icone, titulo, texto e etiquetas
    Entao o grupo "Slide" lista topo, as seis partes na ordem em que sao desenhadas e rodape
    E topo e rodape nao se movem, e partes sem conteudo aparecem como "(vazio)"
    E o grupo "Elementos" so existe quando o slide tem elementos extras

  @auto
  Cenario: CP-02 O cadeado trava uma camada so naquele slide
    Dado a camada "titulo" travada no slide 2
    Entao ela nao e editavel no slide, nao sobe nem desce, nao e deslocada por outra e nao some
    E o titulo dos outros slides continua editavel

  @auto
  Cenario: CP-03 Arrastar troca a camada de lugar e a ordem padrao nao e gravada
    Dado as partes na ordem padrao
    Quando arrasto "texto" sobre "icone"
    Entao "texto" passa a ser a primeira parte do slide
    E ao devolver a ordem padrao nada fica gravado

  @auto
  Cenario: CP-04 Elementos extras sao adicionados, desenhados, editados e removidos
    Dado um slide
    Quando adiciono botao CTA, codigo, loading, paginacao, @ e texto livre
    Entao os seis aparecem depois das partes do slide, com o texto escapado
    E um elemento travado nao e editado, movido nem removido

  @auto
  Cenario: CP-05 Elementos e cadeados sao limpos ao carregar e voltam na recarga
    Dado um documento com camada desconhecida, elemento de tipo invalido e mais de doze elementos
    Entao ficam so as camadas e os tipos conhecidos, no maximo doze elementos

  @auto
  Cenario: CP-06 No navegador, do botao Camadas ao slide recarregado
    Dado um carrossel novo
    Quando clico em "Camadas", travo o titulo, arrasto o texto, adiciono um CTA e edito o texto dele
    Entao o inspetor mostra as abas Camadas, Propriedades e Carrossel
    E o titulo deixa de ser editavel, a ordem muda, o CTA aparece no slide
    E tudo continua depois de recarregar

  @auto
  Cenario: CP-07 O carrossel novo e o exemplo do chat nao pedem duas coisas
    Dado o carrossel inicial e o exemplo dentro da regra do chat
    Entao o revisor nao aponta nada no inicial e o CTA do exemplo pede uma coisa so
    E o texto de um elemento extra tambem passa pelo revisor

  @manual
  Cenario: CP-08 Uso real
    Dado um carrossel real
    Quando uso o inspetor para travar, reordenar e adicionar elementos
    Entao a pessoa confere o PNG e da o aceite
