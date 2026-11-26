# language: pt
# Historia: EP-22.01 (Metadados do projeto e taxonomia de categorias)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Cada projeto guarda categoria e tags no proprio projeto

  @auto
  Cenario: CP-01 Projeto sem project-meta.json devolve os padroes
    Dado um projeto que nao tem project-meta.json
    Quando leio os metadados
    Entao recebo categoria nula, tags vazias, nao fixado, nao arquivado e invalid falso

  @auto
  Cenario: CP-02 Tags sao normalizadas sem perder a ordem
    Dado tags com caixa mista, espacos nas pontas e uma duplicata
    Quando normalizo as tags
    Entao saem em minusculas, aparadas, sem duplicata e na ordem original

  @auto
  Cenario: CP-03 Tag invalida e rejeitada com erro estruturado
    Dado uma tag de 25 caracteres, uma tag vazia, um valor que nao e texto e nove tags
    Quando normalizo
    Entao cada caso e rejeitado com code e campo, e nada e truncado

  @auto
  Cenario: CP-04 Categoria da taxonomia e nula sao aceitas
    Dado a taxonomia inicial
    Quando valido uma categoria existente e a categoria nula
    Entao ambas sao aceitas

  @auto
  Cenario: CP-05 Categoria fora da taxonomia e rejeitada
    Dado a taxonomia inicial
    Quando valido uma categoria que nao esta nela
    Entao e rejeitada com o campo category

  @auto
  Cenario: CP-06 Leitura tolerante nunca lanca erro
    Dado project-meta.json vazio, com JSON invalido, com campo de tipo errado e com categoria fora da taxonomia
    Quando leio os metadados de cada um
    Entao recebo os padroes com invalid verdadeiro e o motivo, sem excecao

  @auto
  Cenario: CP-07 Gravacao por mesclagem
    Dado um projeto com categoria e tags gravadas
    Quando gravo so as tags
    Entao a categoria continua e o updatedAt e definido pelo servidor

  @auto
  Cenario: CP-08 Escrita atomica
    Dado uma gravacao que falha no meio
    Quando o arquivo ja existia
    Entao o conteudo anterior continua inteiro e nao sobra arquivo temporario

  @auto
  Cenario: CP-09 Slug perigoso ou inexistente e rejeitado antes de tocar o disco
    Dado slugs com .., barra, barra invertida e um slug que nao existe
    Quando leio ou gravo
    Entao todos sao rejeitados e nenhum arquivo e criado

  @auto
  Cenario: CP-10 Taxonomia inicial e listagem
    Dado o arquivo global/project-taxonomy.json do repositorio
    Quando leio a taxonomia e listo os metadados de varios projetos
    Entao ha as quatro categorias iniciais com id estavel e a lista traz um registro por slug
