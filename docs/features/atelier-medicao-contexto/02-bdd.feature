# language: pt
# Historia: EP-15.08 (Medicao do contexto enviado pelo chat do Atelie)
Funcionalidade: Medicao do contexto do Atelie

  @auto
  Cenario: CP-01 Tamanho por bloco
    Dado um prototipo com guia, CSS e telas
    Quando a pessoa envia um pedido
    Entao o servidor mede cada bloco e a soma e igual ao que foi enviado

  @auto
  Cenario: CP-02 Prototipo vazio ou motor sem instrucao em texto
    Dado um contexto vazio
    Quando a medicao roda
    Entao os blocos ausentes valem zero e a execucao segue

  @auto
  Cenario: CP-03 Sem conteudo no log
    Dado um pedido e telas
    Quando a linha de log e escrita
    Entao ela tem tamanhos e estado da sessao, nunca o conteudo
