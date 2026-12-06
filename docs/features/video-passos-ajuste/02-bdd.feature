# language: pt
# Historia: EP-37.01 (Passos de 5 s e 10 s no ajuste de inicio e fim)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Passos de ajuste do recorte

  @auto
  Cenario: CP-01 Passos maiores
    Dado um recorte com inicio e fim
    Quando a pessoa usa +5 s no fim ou -10 s no inicio
    Entao a borda anda 5 s ou 10 s e as seis opcoes existem em cada borda

  @auto
  Cenario: CP-02 Limites
    Dado o inicio a 3 s do fim
    Quando a pessoa usa +10 s no inicio
    Entao o inicio para a 1 s do fim e nada sai do video

  @auto
  Cenario: CP-03 Nome acessivel
    Dado o leitor de tela
    Quando percorre os botoes de ajuste
    Entao cada um diz a borda, a quantidade e a direcao, sem nomes repetidos
