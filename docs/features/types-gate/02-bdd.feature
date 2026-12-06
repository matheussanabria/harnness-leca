# language: pt
Funcionalidade: Commit nao aceita erro de tipo novo

  @auto
  Cenario: CP-01 Mover codigo nao cria erro novo
    Entao o mesmo erro em outra linha ou worktree continua conhecido

  @auto
  Cenario: CP-02 Um erro novo entra no lugar de um corrigido
    Entao a verificacao aponta o erro novo mesmo com o total igual

  @auto
  Cenario: CP-03 Commit sem arquivo coberto pela verificacao
    Entao a verificacao de tipos nao roda
