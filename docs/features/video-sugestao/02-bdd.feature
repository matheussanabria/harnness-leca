# language: pt
# Historia: EP-28.03 (Sugestao de trechos)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Sugestao de recortes

  @auto
  Cenario: CP-01 Marcadores de reacao
    Dado uma live com audio extraido
    Quando as reacoes sao pedidas
    Entao vem os picos com tempo, forca e tipo, e a segunda chamada usa o cache

  @auto
  Cenario: CP-02 Lista de motores
    Dado o Claude e o Ollama no computador
    Quando a lista de motores e pedida
    Entao vem o que roda local e o que roda fora, os modelos instalados do Ollama e os motores em breve sem poder escolher

  @auto
  Cenario: CP-03 Consentimento para motor de fora
    Dado o Claude escolhido sem consentimento
    Quando a sugestao e pedida
    Entao e recusada com consent_required e nada e enviado

  @auto
  Cenario: CP-04 So texto com tempos sai da maquina
    Dado um pedido com consentimento
    Quando o motor e chamado
    Entao o conteudo enviado tem so texto e tempos, sem audio, video ou imagem

  @auto
  Cenario: CP-05 Sugestoes entram como pendentes
    Dado um motor que devolve candidatos validos
    Quando o job termina
    Entao os recortes entram em recortes.json como sugeridos pendentes com motivo, gancho e nota

  @auto
  Cenario: CP-06 Duracao e sobreposicao
    Dado candidatos com 5 s, 4 min e sobrepostos
    Quando a selecao e feita
    Entao ficam entre 20 s e 3 min, encaixados nas palavras e sem sobreposicao

  @auto
  Cenario: CP-07 Nota minima
    Dado candidatos abaixo da nota minima
    Quando a selecao e feita
    Entao ficam de fora e o resultado diz quantos

  @auto
  Cenario: CP-08 Nova rodada mantem aceitos
    Dado sugeridos aceitos, sugeridos pendentes e recortes manuais
    Quando a sugestao roda de novo
    Entao so os sugeridos pendentes sao trocados

  @auto
  Cenario: CP-09 Tempo esgotado
    Dado um motor que nao responde em 5 min
    Quando o tempo acaba
    Entao o job termina com engine_timeout

  @auto
  Cenario: CP-10 Motor indisponivel
    Dado o Claude nao conectado
    Quando a sugestao e pedida
    Entao e recusada com engine_unavailable

  @manual
  Cenario: CP-11 Sugerir na tela
    Dado a live de 9 h transcrita
    Quando a pessoa pede sugestoes ao Haiku e aceita uma
    Entao as sugestoes aparecem como Sugerido e a aceita vira recorte da lista
