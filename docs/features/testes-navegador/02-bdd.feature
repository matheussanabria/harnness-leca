# language: pt
Funcionalidade: Testes de navegador nao podem passar pulados

  @auto
  Cenario: CP-01 Todos rodam e passam
    Entao a execucao termina verde

  @auto
  Cenario: CP-02 Um teste de navegador e pulado
    Entao a execucao termina vermelha e nomeia o teste

  @auto
  Cenario: CP-03 Falha ou relatorio incompleto
    Entao a execucao termina vermelha

  @auto
  Cenario: CP-04 Selecao dos arquivos
    Entao os testes de navegador entram na execucao
