# language: pt
# Historia: EP-35.07 (Quebrar o corte pelo limite de cada plataforma)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Quebra do corte pelo limite do destino

  @auto
  Cenario: CP-01 Corte dentro do limite nao e dividido
    Dado um corte de 50 segundos para o destino TikTok
    Quando o plano do lote e montado
    Entao ha uma unica saida e ela e identica a de antes

  @auto
  Cenario: CP-02 Corte acima do limite vira partes
    Dado um corte de 170 segundos para o destino TikTok
    Quando o plano do lote e montado
    Entao ha partes consecutivas de ate 60 segundos, em ordem, cobrindo o corte, cada uma terminando em fim de frase

  @auto
  Cenario: CP-03 Cada destino usa o seu limite
    Dado um corte de 170 segundos com os destinos Reels e TikTok
    Quando o plano do lote e montado
    Entao o Reels tem uma saida e o TikTok tem tres partes

  @auto
  Cenario: CP-04 Nenhuma parte abaixo do minimo
    Dado um corte de 125 segundos para o destino TikTok
    Quando o plano do lote e montado
    Entao nenhuma parte tem menos de 15 segundos e nenhuma passa de 60

  @auto
  Cenario: CP-05 Titulo e nome seguem a ordem
    Dado um corte dividido em tres partes
    Quando o plano do lote e montado
    Entao os titulos terminam em "(parte N de 3)" e os nomes de pasta mantem a ordem

  @auto
  Cenario: CP-06 Limite de partes
    Dado um corte que precisaria de mais de seis partes no destino
    Quando o plano do lote e montado
    Entao sao geradas seis partes e o excedente e sinalizado

  @auto
  Cenario: CP-07 Destino horizontal nao e dividido
    Dado um corte de 10 minutos para o destino YouTube
    Quando o plano do lote e montado
    Entao ha uma unica saida

  @auto
  Cenario: CP-08 O plano mostra as partes antes de renderizar
    Dado um corte com o destino TikTok acima do limite
    Quando a pessoa pede o plano
    Entao a resposta traz quantas partes e a duracao de cada uma e nada e renderizado

  @manual
  Cenario: CP-09 Aviso no card
    Dado um corte de 3 minutos com os destinos Reels e TikTok
    Quando a pessoa abre o card
    Entao o Reels mostra "1 video" e o TikTok mostra "3 partes de ate 60 s"
