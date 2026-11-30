# language: pt
# Historia: EP-28.04 (Marcacao manual de recortes)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Marcacao manual de recortes

  @auto
  Cenario: CP-01 Marca encaixa na borda da palavra
    Dado uma marca a 0,2 s de uma palavra e folga de 0,3 s
    Quando a marca e criada
    Entao ela fica na borda da palavra menos a folga

  @auto
  Cenario: CP-02 Marca no silencio mantem o tempo do player
    Dado nenhuma palavra a menos de 1 s do player
    Quando a marca e criada
    Entao ela fica no tempo do player

  @auto
  Cenario: CP-03 Selecionar palavras cria um recorte
    Dado palavras selecionadas no texto
    Quando a selecao termina
    Entao um recorte manual vai do inicio da primeira ao fim da ultima, com a folga

  @auto
  Cenario: CP-04 Fora do limite do destino so avisa
    Dado um recorte de 64 s para Shorts
    Quando a lista e conferida
    Entao aparece um aviso com o limite e a aprovacao continua possivel

  @auto
  Cenario: CP-05 Sobreposicao e permitida e sinalizada
    Dado dois recortes que se sobrepoem
    Quando a lista e conferida
    Entao os dois ficam na lista com aviso de sobreposicao

  @auto
  Cenario: CP-06 A lista sobrevive a recarga
    Dado uma lista salva
    Quando a tela e reaberta
    Entao a mesma lista volta, e um salvamento com rev antigo e recusado com stale_clips

  @auto
  Cenario: CP-07 Recorte invalido e recusado
    Dado um recorte com fim depois da fonte, inicio maior que o fim ou destino desconhecido
    Quando a lista e salva
    Entao o servidor recusa com o motivo e nada e gravado

  @auto
  Cenario: CP-08 Visao geral da live
    Dado uma live transcrita com audio extraido
    Quando a visao geral e pedida
    Entao vem a densidade de fala e o volume em blocos de 5 s, e a segunda chamada usa o cache

  @auto
  Cenario: CP-09 Sugerido aceito ou descartado
    Dado um recorte sugerido
    Quando a pessoa aceita ou descarta
    Entao ele vira recorte aceito com a origem sugerida, ou sai da lista

  @auto
  Cenario: CP-10 Janela de zoom
    Dado uma live de 2 h e o zoom de 10 min
    Quando o player esta perto do inicio ou do fim
    Entao a janela tem 10 min e nao passa dos limites da fonte

  @manual
  Cenario: CP-11 Marcar, ajustar e pre-visualizar na tela
    Dado a live importada e transcrita
    Quando a pessoa marca, ajusta e pre-visualiza um recorte a 1280 px e a 320 px
    Entao o trecho toca so entre o inicio e o fim e nada estoura a largura
