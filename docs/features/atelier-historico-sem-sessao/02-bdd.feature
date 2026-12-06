# language: pt
# Historia: EP-15.10 (Historico preservado em motores sem sessao no Atelie)
Funcionalidade: Historico em motores sem sessao

  @auto
  Cenario: CP-01 Gemini
    Dado o Gemini com id de sessao
    Quando o segundo turno roda
    Entao o pedido original vai no historico

  @auto
  Cenario: CP-02 Ollama
    Dado o Ollama
    Quando o segundo turno roda
    Entao o pedido original vai no historico

  @auto
  Cenario: CP-03 Codex com sessao
    Dado o Codex com sessao
    Quando um turno roda
    Entao vai so a ultima mensagem
