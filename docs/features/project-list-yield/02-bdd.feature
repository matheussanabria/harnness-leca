# language: pt
# Mudanca: GET /api/projects nao prende o servidor enquanto varre os projetos (achado da 22.04)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: O servidor responde outros pedidos durante a primeira carga da lista

  @auto
  Cenario: CP-01 Outros trabalhos rodam entre um projeto e outro
    Dado tres projetos
    Quando a lista e montada
    Entao o laco de eventos gira pelo menos uma vez por projeto e a lista sai completa
