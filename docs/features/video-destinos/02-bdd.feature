# language: pt
# Historia: EP-28.01 (Destinos e formatos de saida)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Destinos e formatos de saida

  @auto
  Cenario: CP-01 Destinos
    Quando uso a funcionalidade
    Entao os quatro destinos dao formato, fps e faixa sugerida

  @auto
  Cenario: CP-02 Aviso de duracao
    Quando uso a funcionalidade
    Entao duracao fora da faixa e aviso e aponta para a plataforma

  @auto
  Cenario: CP-03 Formato e proporcao
    Quando uso a funcionalidade
    Entao o contrato aceita 16:9 e a conferencia segue o destino

  @auto
  Cenario: CP-04 Recusas
    Quando uso a funcionalidade
    Entao destino desconhecido e legenda horizontal sao recusados sem gravar

  @auto
  Cenario: CP-05 Render real
    Quando uso a funcionalidade
    Entao um render 16:9 sai em 1920x1080 e passa na conferencia
