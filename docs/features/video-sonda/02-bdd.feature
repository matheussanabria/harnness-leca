# language: pt
# Historia: EP-27.03 (Sonda de midia)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Sonda de midia de video gravado

  @auto
  Cenario: CP-01 Video de celular gravado em retrato
    Dado um arquivo guardado em 1920x1080 com rotacao de 90 graus
    Quando faco a sonda
    Entao a largura e 1080 e a altura e 1920

  @auto
  Cenario: CP-02 Rotacoes e pixels nao quadrados
    Dado rotacoes de 90, 180, 270, -90 e a etiqueta antiga rotate
    Quando faco a sonda
    Entao a largura e a altura trocam so em 90 e 270
    E uma proporcao de pixel diferente de 1 corrige a largura com aviso

  @auto
  Cenario: CP-03 Frame rate variavel
    Dado uma media de 21,72 fps e um nominal de 30 fps
    Quando faco a sonda
    Entao fpsVariable e verdadeiro com o aviso variable_fps
    E um video de 30 fps constante nao tem o aviso

  @auto
  Cenario: CP-04 Audio, HDR e inicio incomum
    Dado um arquivo sem audio, outro em HDR e outro com inicio fora do normal
    Quando faco a sonda
    Entao os avisos no_audio, hdr_source e odd_start_time aparecem
    E o audio presente informa codec, taxa e canais

  @auto
  Cenario: CP-05 Arquivo acima do limite
    Dado um arquivo maior que o limite de bytes ou mais longo que o limite de duracao
    Quando aplico os limites
    Entao recebo too_large ou too_long e nenhum limite passa de 6 horas

  @auto
  Cenario: CP-06 Erros com codigo
    Quando o arquivo nao existe, nao e video, o ffprobe falta ou demora demais
    Entao recebo file_not_found, not_media, ffprobe_missing ou probe_timeout
    E um arquivo sem faixa de video recebe no_video_stream

  @auto
  Cenario: CP-07 Gravar trabalho/sonda.json dentro da pasta do video
    Dado uma pasta de video em caminho com espaco e acento
    Quando faco a sonda de bruto/gravacao.mp4
    Entao trabalho/sonda.json e gravado com o esquema video-probe@1 e os avisos
    E um caminho com ".." e recusado e o ffprobe recebe um vetor de argumentos com -i

  @auto
  Cenario: CP-08 Sonda real com o ffprobe da maquina
    Dado clipes gerados pelo ffmpeg, um girado e um de fps variavel
    Quando faco a sonda de verdade
    Entao os numeros batem com o clipe gerado
    E o teste e pulado quando o ffmpeg nao esta instalado
