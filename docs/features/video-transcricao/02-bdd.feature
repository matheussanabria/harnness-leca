# language: pt
# Historia: EP-27.04 (Transcricao com tempo por palavra)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Transcricao de video gravado

  @auto
  Cenario: CP-01 Normalizar as palavras do motor
    Dado palavras em segundos, fora de ordem, com marcacao, vazias e com fim menor que o inicio
    Quando normalizo
    Entao saem palavras em milissegundos inteiros, ordenadas, limpas e com fim maior que o inicio
    E elas passam no validador de captions@1

  @auto
  Cenario: CP-02 Gerar o srt
    Dado palavras com pausas
    Quando gero o srt
    Entao cada legenda termina numa pausa, em 7 palavras, 42 caracteres ou 5 s
    E o tempo usa o formato HH:MM:SS,mmm

  @auto
  Cenario: CP-03 Gravar transcricao.json e transcricao.srt
    Dado um motor de teste e uma pasta de video com espaco e acento
    Quando transcrevo bruto/gravacao.mp4
    Entao trabalho/transcricao.json tem o esquema transcription@1, idioma, modelo, motor local e as palavras
    E trabalho/transcricao.srt existe e nao sobra arquivo temporario nem parcial
    E mais de 50000 palavras nao derrubam a transcricao

  @auto
  Cenario: CP-04 Progresso e saida por trechos
    Dado um motor que entrega 3 trechos
    Quando transcrevo
    Entao o arquivo parcial ja tem um trecho antes do segundo chegar
    E o progresso e informado a cada trecho com o tempo feito e o total
    E uma falha no meio mantem o arquivo parcial

  @auto
  Cenario: CP-05 Extrair o audio em WAV mono 16 kHz
    Quando extraio o audio
    Entao o ffmpeg recebe um vetor de argumentos com -i, -vn, -ac 1 e -ar 16000
    E um video sem audio recebe no_audio, e uma falha ou demora recebe audio_extract_failed

  @auto
  Cenario: CP-06 Modelo e idioma validados
    Quando o modelo ou o idioma fogem da lista permitida, como "--help" ou "../x"
    Entao recebo invalid_model ou invalid_language e nada roda

  @auto
  Cenario: CP-07 Motor remoto so com consentimento
    Dado um motor que envia o audio para fora
    Quando transcrevo sem consentimento
    Entao recebo consent_required e o audio nem e extraido
    E os motores locais nunca pedem consentimento
    E o motor local fica offline, a menos que o download do modelo seja pedido

  @auto
  Cenario: CP-08 Protocolo do motor local
    Dado um programa que escreve uma linha JSON por evento
    Quando o rodo pelo adaptador
    Entao ruido que nao e JSON e ignorado e erro, saida sem done e cancelamento viram erros com codigo

  @auto
  Cenario: CP-09 Audio longo em janelas
    Dado um audio com trechos de silencio
    Quando o motor divide o audio em janelas
    Entao as janelas sao contiguas, cobrem o audio todo, nao passam do tamanho maximo
    E cada corte cai dentro de um silencio

  @manual
  Cenario: CP-10 Transcricao real em portugues
    Dado o video gravado pelo usuario
    Quando transcrevo com o motor local
    Entao registro tempo, memoria e erros no relatorio da 27.00
