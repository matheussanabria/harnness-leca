# language: pt
# Historia: EP-28.11 (Transcricao progressiva)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Marcar recortes enquanto a transcricao ainda roda

  @auto
  Cenario: CP-01 Marca na parte ja transcrita e salva sem esperar o fim
    Dado uma live de 3 h com a primeira hora transcrita e o job rodando
    Quando a pessoa marca um trecho na primeira hora
    Entao a marca e salva com o tempo correto

  @auto
  Cenario: CP-02 O limite avanca quando uma janela termina
    Dado o job rodando
    Quando uma janela termina
    Entao o limite "transcrito ate" avanca e as palavras novas aparecem

  @auto
  Cenario: CP-03 Marca depois do limite guarda o tempo do player
    Dado um ponto depois do limite transcrito
    Quando a pessoa cria uma marca
    Entao ela guarda o tempo do player

  @auto
  Cenario: CP-04 Job interrompido ou falho mantem a visao parcial
    Dado o job interrompido por reinicio ou por falha
    Quando a pessoa abre a etapa de recortes
    Entao a parte transcrita continua visivel com o limite da ultima janela concluida

  @auto
  Cenario: CP-05 A transcricao final substitui a visao parcial
    Dado a visao parcial aberta
    Quando a transcricao completa fica pronta
    Entao a resposta deixa de ser parcial e traz todas as palavras

  @auto
  Cenario: CP-06 Recortes salvos durante a visao parcial sobrevivem ao fim do job
    Dado recortes salvos durante a visao parcial
    Quando o job termina
    Entao todos continuam com os mesmos tempos

  @auto
  Cenario: CP-07 Linha incompleta no arquivo parcial e ignorada
    Dado uma linha cortada no fim do arquivo parcial
    Quando a parte pronta e lida
    Entao a linha e ignorada e a resposta e valida

  @manual
  Cenario: CP-08 Marcar numa live longa real enquanto ela transcreve
    Dado uma live de pelo menos 1 h sendo transcrita no painel
    Quando a pessoa marca um recorte antes e outro depois do limite, a 1280 px e a 320 px
    Entao os dois ficam salvos, o limite avanca sozinho e nada estoura a largura
