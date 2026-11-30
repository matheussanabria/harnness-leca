# language: pt
# Historia: EP-28.07 (Fonte de varias horas)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Fonte de varias horas

  @auto
  Cenario: CP-01 Live de 7 h aceita com o padrao
    Dado uma fonte de 7 h e o limite padrao de 8 h
    Quando a sonda confere a fonte
    Entao a fonte e aceita e segue para a extracao de audio

  @auto
  Cenario: CP-02 Limite configurado maior
    Dado HARNESS_VIDEO_MAX_SOURCE_S igual a 10 h
    Quando uma fonte de 9 h e conferida
    Entao ela e aceita

  @auto
  Cenario: CP-03 Fonte acima do limite
    Dado uma fonte de 9 h e o limite padrao de 8 h
    Quando a sonda confere a fonte
    Entao ela e recusada com mensagem que cita o limite e a variavel

  @auto
  Cenario: CP-04 Configuracao acima do teto
    Dado HARNESS_VIDEO_MAX_SOURCE_S acima de 12 h ou invalido
    Quando o servidor le a configuracao
    Entao o valor e recusado, o padrao de 8 h e usado e um aviso cita o teto

  @auto
  Cenario: CP-05 Saida segue limitada
    Dado uma fonte de 7 h
    Quando o video final passaria de HARNESS_VIDEO_MAX_DURATION_S
    Entao a saida continua recusada

  @auto
  Cenario: CP-06 Falta de espaco antes da extracao
    Dado pouco espaco livre no volume de trabalho
    Quando a extracao de audio vai comecar
    Entao ela nao inicia e o erro informa o espaco necessario e o disponivel

  @manual
  Cenario: CP-07 Medicao real
    Dado uma live real longa na maquina de referencia
    Quando a medicao ponta a ponta termina
    Entao o dossie traz tempos de sonda, extracao e transcricao, pico de memoria e tamanho do indice
