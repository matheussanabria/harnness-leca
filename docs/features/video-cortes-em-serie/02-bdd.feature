# language: pt
# Historia: EP-35.01 (Cortes em serie: varios verticais e um horizontal de um trecho denso)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Cortes em serie de um trecho denso

  @auto
  Cenario: CP-01 Trecho denso vira partes e um horizontal
    Dado um trecho de 7 minutos escolhido pela selecao
    Quando a serie e proposta
    Entao ha partes verticais em ordem, cada uma ate 3 minutos e terminando em fim de frase, e um candidato horizontal do trecho inteiro no destino YouTube

  @auto
  Cenario: CP-02 Trecho dentro da faixa nao divide
    Dado um trecho de ate 3 minutos
    Quando a sugestao roda
    Entao o corte segue como um unico candidato, sem serie

  @auto
  Cenario: CP-03 Excedente do limite de partes e sinalizado
    Dado um trecho que precisaria de mais partes que o limite
    Quando a serie e proposta
    Entao as primeiras partes ficam, o horizontal cobre tudo e partsLeftOut diz quantas ficaram de fora

  @auto
  Cenario: CP-04 Partes informadas pelo modelo
    Dado uma resposta com partes dentro do trecho
    Quando a serie e proposta
    Entao as partes validas mantem o titulo, uma parte acima de 3 minutos e dividida de novo e uma parte fora do trecho e ignorada

  @auto
  Cenario: CP-05 A serie fica gravada na lista
    Dado uma serie gravada com seriesId, part, parts e partsLeftOut
    Quando a lista e salva e lida de novo
    Entao os campos ficam e um valor invalido e recusado

  @manual
  Cenario: CP-06 A pessoa avalia as series da live
    Dado a live os-socios-genios
    Quando a pessoa roda a sugestao
    Entao compara com os 5 pacotes da referencia do NotebookLM e da a nota de 1 a 5
