# language: pt
# Historia: EP-21.11 (Vinculos), fatia do backend
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Campo links do board

  @auto
  Cenario: CP-01 Validar e deduplicar
    Dado um board criado com links repetidos
    Quando leio o board
    Entao os links estao na raiz, sem repeticao

  @auto
  Cenario: CP-02 Rejeitar invalidos
    Dado links com tipo ou id invalido, ou mais de 20
    Quando crio o board
    Entao recebo INVALID_LINKS

  @auto
  Cenario: CP-03 Boards antigos
    Dado um board sem links
    Quando leio e listo
    Entao nao ha campo links

  @auto
  Cenario: CP-04 Filtro na listagem
    Dado boards com vinculos diferentes
    Quando listo com link=story:EP-21.12
    Entao so volta o vinculado

  @auto
  Cenario: CP-05 Atualizar so os links
    Dado um board vinculado
    Quando envio apenas links na atualizacao
    Entao titulo e dados ficam e lista vazia remove o campo
