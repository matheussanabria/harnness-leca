# language: pt
# Mudanca: importador do backlog respeita dependencias: [] explicito (pedido do Matheus, EP-22)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: O importador do backlog respeita a dependencia declarada na historia

  @auto
  Cenario: CP-01 dependencias vazio explicito significa sem dependencia
    Dado uma historia com "dependencias: []" que nao e a primeira do epico
    Quando o backlog e importado
    Entao a historia nao depende da anterior

  @auto
  Cenario: CP-02 dependencia declarada e mantida
    Dado historias com dependencias declaradas
    Quando o backlog e importado
    Entao as dependencias declaradas sao as do ledger

  @auto
  Cenario: CP-03 sem a linha dependencias a historia depende da anterior
    Dado uma historia cujo documento nao tem a linha dependencias
    Quando o backlog e importado
    Entao ela depende da anterior, como antes

  @auto
  Cenario: CP-04 sem documento mantem a dependencia da anterior
    Dado uma historia do indice sem link para documento
    Quando o backlog e importado
    Entao ela depende da anterior, como antes

  @auto
  Cenario: CP-05 a primeira historia do epico nunca tem dependencia
    Dado a primeira historia de um epico
    Quando o backlog e importado
    Entao nao tem dependencia

  @auto
  Cenario: CP-06 lista vazia com espacos conta como explicita; chave sem valor nao
    Dado "dependencias:   [ ]" e "dependencias:" sem valor
    Quando o backlog e importado
    Entao a primeira e livre e a segunda depende da anterior
