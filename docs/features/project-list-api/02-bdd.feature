# language: pt
# Historia: EP-22.02 (API de projetos: lista leve e gravacao de metadados)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Uma chamada lista os projetos com classificacao e outra grava os metadados

  @auto
  Cenario: CP-01 A lista traz todos os projetos com padroes, taxonomia e contagens
    Dado projetos com e sem metadados e com conversas
    Quando peco GET /api/projects
    Entao recebo um registro por projeto, ordenado por slug, com os campos do contrato, a taxonomia e invalidCount zero

  @auto
  Cenario: CP-02 A lista inclui arquivados
    Dado um projeto arquivado
    Quando peco a lista
    Entao ele vem com archived verdadeiro e quem consome filtra

  @auto
  Cenario: CP-03 Metadado invalido nao derruba a lista
    Dado projetos com project-meta.json em JSON invalido e com categoria fora da taxonomia
    Quando peco a lista
    Entao respondo 200, os dois vem com invalid verdadeiro e os padroes, e invalidCount e 2

  @auto
  Cenario: CP-04 POST grava por mesclagem e o GET seguinte reflete
    Dado um projeto sem metadados
    Quando gravo categoria e tags e depois so o fixado
    Entao recebo o registro atualizado, os campos nao enviados continuam e a lista mostra a mudanca

  @auto
  Cenario: CP-05 Escrita fora do loopback e recusada
    Dado um pedido POST vindo de outro endereco
    Quando o servidor trata o pedido
    Entao responde 403 e o arquivo continua igual, e do loopback o mesmo pedido funciona

  @auto
  Cenario: CP-06 Slug desconhecido e 404 e corpo invalido e 400 com code e campo
    Dado um slug que nao existe e corpos com tag longa, tags demais, categoria invalida, campo nao editavel, tipo errado e JSON quebrado
    Quando envio cada um
    Entao recebo 404 ou 400 com code e field, e nada e criado

  @auto
  Cenario: CP-07 Nenhuma requisicao dispara scan novo
    Dado a lista ja carregada uma vez
    Quando repito a lista e gravo metadados
    Entao nenhum scan acontece, e um projeto novo e varrido uma unica vez

  @auto
  Cenario: CP-08 As rotas existentes continuam respondendo
    Dado o servidor com o grupo de rotas novo
    Quando peco a Visao geral, um projeto e os motores
    Entao todos respondem 200

  @auto
  Cenario: CP-09 Cem projetos listam rapido com o cache quente
    Dado 100 projetos
    Quando peco a lista duas vezes
    Entao a segunda resposta sai em menos de um segundo
