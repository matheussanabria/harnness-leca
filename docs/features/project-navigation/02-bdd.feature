# language: pt
# Historia: EP-22.03 (Modelo puro da lista de projetos)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: As regras da lista de projetos vivem em um modulo puro que as telas so chamam

  @auto
  Cenario: CP-01 Busca sem acento e sem caixa por slug, categoria e tag
    Dado uma lista com projetos, categorias e tags acentuadas
    Quando busco "tre", "treino", "saude" e "NEGOCIOS"
    Entao acho meus-treinos, pela tag, pelo texto sem acento e pela categoria; projeto sem categoria casa com "sem categoria"

  @auto
  Cenario: CP-02 Varias palavras exigem todas
    Dado a lista de projetos
    Quando busco "core loja" e "core zzz"
    Entao so acho o projeto que casa as duas palavras, e nada quando uma falha

  @auto
  Cenario: CP-03 Tags em regra E, categoria unica e arquivados escondidos
    Dado projetos com tags, categorias e um arquivado
    Quando filtro por tags, por categoria e por "sem categoria", com e sem mostrar arquivados
    Entao as tags valem em conjunto, a categoria e unica e o arquivado so aparece quando pedido

  @auto
  Cenario: CP-04 Nenhuma funcao altera a entrada
    Dado a lista e os filtros originais
    Quando filtro, ordeno, conto facetas e agrupo
    Entao a lista e os filtros continuam identicos

  @auto
  Cenario: CP-05 Ordenacao estavel, sem lastChatAt no fim
    Dado projetos com e sem lastChatAt e com empates
    Quando ordeno por data, nome, conversas e revisoes, em ordem crescente e decrescente
    Entao o desempate e pelo slug, os sem data ficam no fim e um campo desconhecido usa a ordem padrao

  @auto
  Cenario: CP-06 Contagens por faceta e tags vazias
    Dado filtros ativos
    Quando conto categorias e tags
    Entao cada contagem aplica os demais filtros e a tag que zera o resultado vem marcada empty

  @auto
  Cenario: CP-07 Seletor: fixados, recentes e todos
    Dado projetos fixados, recentes, arquivados e um projeto ativo
    Quando agrupo para o seletor
    Entao nao ha arquivados, nenhum projeto repete entre fixados e recentes, o ativo nao e recente e o limite padrao e 3

  @auto
  Cenario: CP-08 Destaque da busca no slug
    Dado um slug e uma busca
    Quando calculo o trecho que casou
    Entao recebo inicio e fim, ou nulo quando nada casa

  @auto
  Cenario: CP-09 Entrada de tag segue a regra da API
    Dado textos de tag validos e invalidos
    Quando normalizo a entrada
    Entao recebo ok com o valor, ou o motivo: empty, too-long ou not-text

  @auto
  Cenario: CP-10 Estado de tela de ida e volta e restauracao tolerante
    Dado filtros validos e um estado salvo com lixo, tipo errado ou campo ausente
    Quando converto e restauro
    Entao os validos voltam iguais e o resto cai no padrao, sem erro

  @auto
  Cenario: CP-11 Desempenho com 100 projetos
    Dado 100 projetos
    Quando filtro e ordeno
    Entao leva menos de 100 ms
