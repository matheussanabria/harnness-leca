# language: pt
# Historia: EP-36.07 (o main fica livre para merge)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Main livre para merge com varios chats em paralelo

  @auto
  Cenario: CP-01 Duas worktrees registram e os branches sao mesclados sem conflito
    Dado dois branches que acrescentam um registro executivo cada
    Quando os dois sao mesclados no main
    Entao nao ha conflito e os dois registros aparecem

  @auto
  Cenario: CP-02 Relatorio junta o historico antigo e os registros novos
    Dado registros no log.jsonl e um registro novo
    Quando o registro e lido
    Entao todos aparecem em ordem

  @auto
  Cenario: CP-03 Resolves aponta para id antigo e para id novo
    Dado uma pendencia antiga e uma nova
    Quando as duas sao resolvidas
    Entao nenhuma fica em aberto

  @auto
  Cenario: CP-04 Linha nova no log.jsonl e recusada
    Dado um commit comum com linha acrescentada no log.jsonl
    Entao o commit e recusado com a orientacao de registrar pelo comando

  @auto
  Cenario: CP-05 Edicao de codigo no checkout principal e recusada
    Dado um arquivo de codigo no checkout principal
    Quando o agente tenta editar
    Entao a edicao e recusada, e na worktree e aceita

  @auto
  Cenario: CP-06 Commit de codigo no main e recusado
    Dado um commit no main que nao e merge
    Entao codigo e recusado e documentacao passa

  @auto
  Cenario: CP-07 Excecao explicita
    Dado HARNESS_ALLOW_MAIN=1
    Entao a edicao e o commit passam

  @manual
  Cenario: CP-08 Chat real recebe a recusa
    Dado um chat do Claude Code no checkout principal
    Quando ele tenta editar um arquivo de codigo
    Entao recebe a recusa e cria uma worktree
