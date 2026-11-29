# language: pt
# Historia: EP-27.11 (Painel de video)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# CP-09 a CP-13 rodam em scripts/e2e-video.js (npm run e2e:video) e sao @manual para o gate.
Funcionalidade: Editor de video em tela propria

  @auto
  Cenario: CP-01 Lista e estado
    Quando consulto os videos do projeto
    Entao a etapa seguinte segue os arquivos do pipeline

  @auto
  Cenario: CP-02 Correcao de palavras
    Quando corrijo o texto de uma palavra
    Entao os tempos ficam e entrada invalida ou de outra origem e recusada

  @auto
  Cenario: CP-03 Jobs do painel
    Quando inicio uma transcricao ou cortes
    Entao pedido invalido e recusado antes de entrar na fila

  @auto
  Cenario: CP-04 Aprovacao pela tela
    Quando aprovo um video
    Entao preciso confirmar que assisti, o video precisa estar conferido e o hash atual

  @auto
  Cenario: CP-05 Etapa mostrada
    Quando um render esta rodando
    Entao a etapa Renderizar fica marcada

  @auto
  Cenario: CP-06 Regra de aprovar
    Quando a conferencia falhou, nao rodou, nao assisti ou ja aprovei
    Entao o botao Aprovar fica desligado

  @auto
  Cenario: CP-07 Nome do video e tempo
    Quando digito um nome com acento e simbolos
    Entao ele vira um id valido ou e recusado

  @auto
  Cenario: CP-08 Cliente da API
    Quando o servidor recusa
    Entao vejo a mensagem e o codigo dele

  @manual
  Cenario: CP-09 Envio
    Dado um video novo
    Quando envio uma gravacao
    Entao a tela segue para a transcricao

  @manual
  Cenario: CP-10 Transcricao e correcao
    Quando transcrevo e corrijo uma palavra
    Entao o texto e salvo sem mudar o tempo

  @manual
  Cenario: CP-11 Render e conferencia
    Quando renderizo
    Entao vejo o resultado da conferencia e a aprovacao comeca desligada

  @manual
  Cenario: CP-12 Aprovar
    Quando confirmo que assisti e aprovo
    Entao a aprovacao fica registrada para aquele arquivo

  @manual
  Cenario: CP-13 Celular
    Quando abro no celular
    Entao nao ha rolagem horizontal

  @auto
  Cenario: CP-09 Lista de cortes
    Quando o video tem cortes
    Entao cada trecho removido tem seu ponto no video final

  @auto
  Cenario: CP-06 Gravacao com intervalos
    Quando reproduzo uma gravacao pelo painel
    Entao so a pasta bruto e servida, com intervalos

  @manual
  Cenario: CP-14 Ver cada corte
    Quando clico em Ouvir a emenda ou Ver o que saiu
    Entao o trecho toca no player
