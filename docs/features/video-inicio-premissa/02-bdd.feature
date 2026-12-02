# language: pt
# Historia: EP-35.03 (Inicio do corte recua para incluir a pergunta ou a premissa)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Inicio do corte com a premissa

  @auto
  Cenario: CP-01 Corte que comeca em conectivo recua
    Dado um candidato que comeca em "entao isso significa"
    Quando a selecao valida o candidato
    Entao o inicio recua ate a frase que traz a premissa e o corte mostra quanto recuou

  @auto
  Cenario: CP-02 Recuo dentro da duracao do destino
    Dado um recuo que passaria de 3 minutos
    Quando a selecao valida o candidato
    Entao o inicio recua e o fim cede, e o corte continua entre 20 segundos e 3 minutos

  @auto
  Cenario: CP-03 Premissa informada pelo modelo
    Dado uma resposta com premissa_em antes do inicio
    Quando a resposta e lida e o corte e escolhido
    Entao o corte comeca na palavra da premissa e uma premissa invalida ou longe demais e ignorada

  @auto
  Cenario: CP-04 O pedido pede a premissa e o recuo fica guardado
    Dado o pedido ao modelo e a sugestao gravada
    Quando o corte foi recuado
    Entao o pedido define premissa_em e a sugestao guarda pulledBackMs, que um salvamento nao altera

  @manual
  Cenario: CP-05 Trecho 5 da live os-socios-genios
    Dado a live de referencia da revisao da 28.12
    Quando a sugestao roda
    Entao o corte inclui a abstracao do que sao numeros e a pessoa da nota de 1 a 5
