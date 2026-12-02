# language: pt
# Historia: EP-35.02 (Cortar por entidade: nomes, regioes e simbolos)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Entidades nos cortes sugeridos

  @auto
  Cenario: CP-01 Pontos proximos sobre a mesma entidade viram um corte
    Dado uma transcricao que cita Newton em dois pontos proximos
    Quando a sugestao roda
    Entao um candidato agrupa os dois pontos e mostra Newton como entidade

  @auto
  Cenario: CP-02 Entidade que a fala nao diz e descartada
    Dado uma entidade devolvida pelo modelo que nao consta na transcricao
    Quando a resposta e validada
    Entao ela e descartada, sem diferenciar maiusculas nem acentos

  @auto
  Cenario: CP-03 Entidades guardadas para filtrar a lista
    Dado candidatos com entidades
    Quando a sugestao e gravada
    Entao cada corte guarda suas entidades e e possivel selecionar os de uma entidade

  @auto
  Cenario: CP-04 Pedido e contrato
    Dado o pedido ao modelo e uma sugestao com entidade invalida
    Quando o pedido e montado e o arquivo e validado
    Entao o pedido pede entidades e o contrato recusa a entidade invalida

  @manual
  Cenario: CP-05 Filtro por entidade na lista
    Dado a lista de sugestoes com entidades
    Quando a pessoa escolhe uma entidade
    Entao a lista mostra so os cortes dela (depende da aprovacao do prototipo)

  @manual
  Cenario: CP-06 Trecho 2 da live os-socios-genios
    Dado a live de referencia da revisao da 28.12
    Quando a sugestao roda
    Entao Euclides, Newton, Galileu e Gauss aparecem como entidades e a pessoa da nota de 1 a 5
