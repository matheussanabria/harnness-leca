# language: pt
# Historia: EP-27.05 (Cortes automaticos por pausa)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Cortes automaticos por pausa

  @auto
  Cenario: CP-01 Pausa longa vira corte com folga
    Dado a transcricao com tempo por palavra
    Quando planejo os cortes
    Entao a pausa maior que o minimo e removida com folga ao lado das palavras, inclusive no inicio e no fim

  @auto
  Cenario: CP-02 Nenhum corte cai dentro de uma palavra
    Dado palavras sobrepostas e fora de ordem
    Quando planejo os cortes
    Entao nenhum corte invade uma palavra

  @auto
  Cenario: CP-03 Duracao final
    Quando planejo os cortes
    Entao a duracao final e a soma dos trechos mantidos e os trechos sao um corte manual valido

  @auto
  Cenario: CP-04 Pausa com som fica
    Dado os silencios do audio
    Quando planejo os cortes
    Entao so a parte silenciosa de uma pausa e removida

  @auto
  Cenario: CP-05 Limites
    Quando os parametros sao invalidos recebo o erro com codigo
    E acima do limite de trechos os cortes mais curtos sao ignorados primeiro

  @auto
  Cenario: CP-06 Leitura dos silencios
    Quando o ffmpeg informa os silencios
    Entao um silencio aberto no fim dura ate o fim do video

  @auto
  Cenario: CP-07 Arquivo de cortes com ffmpeg real
    Dado um video com som nao transcrito no meio de uma pausa
    Quando gero os cortes
    Entao cortes.json mantem esse som e o render consegue le-lo

  @auto
  Cenario: CP-08 Erros
    Quando falta a transcricao ou os cortes, ou eles sao de outro video
    Entao recebo o erro com codigo
