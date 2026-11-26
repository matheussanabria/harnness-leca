# language: pt
# Historia: EP-27.02 (video-doctor e convencao de pastas do video)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Doctor de video e pastas do video

  @auto
  Cenario: CP-01 A variavel de ambiente vence e um valor invalido nao cai no PATH
    Dado HARNESS_FFMPEG_PATH apontando para um arquivo existente
    Quando resolvo o ffmpeg
    Entao o caminho vem da variavel
    E se ela apontar para um arquivo inexistente o resultado e "nao encontrado" com o motivo

  @auto
  Cenario: CP-02 O PATH so vale com pastas absolutas e, no Windows, so com .exe
    Dado uma entrada relativa no PATH e um ffmpeg.cmd
    Quando resolvo o ffmpeg
    Entao nada disso e aceito

  @auto
  Cenario: CP-03 Pasta conhecida do winget quando o PATH nao foi atualizado
    Dado o ffmpeg.exe so em WinGet/Links
    Quando resolvo o ffmpeg
    Entao ele e encontrado com a origem "known"

  @auto
  Cenario: CP-04 Item ausente mostra como resolver e opcional nao reprova
    Dado uma maquina sem ffmpeg e sem yt-dlp
    Quando rodo o doctor
    Entao o ffmpeg aparece como AUSENTE com o comando winget sugerido
    E o yt-dlp aparece como opcional
    E o resultado geral e reprovado so pelos obrigatorios

  @auto
  Cenario: CP-05 Pastas com espaco e acento, criadas sob demanda
    Dado um projeto numa pasta com espaco e acento
    Quando preparo o video "reel-01"
    Entao as cinco subpastas existem
    E preparar de novo nao apaga arquivos

  @auto
  Cenario: CP-06 Nomes e caminhos que saem da pasta sao recusados
    Quando o projeto, o id ou o caminho relativo usam "..", barra invertida, caminho absoluto ou letra de unidade
    Entao recebo VideoPathError com o codigo invalid_name ou invalid_path

  @auto
  Cenario: CP-07 O doctor nao instala nada
    Quando rodo o doctor com um executor registrando as chamadas
    Entao so existem consultas de versao e a importacao do faster-whisper
    E o codigo do modulo nao usa shell nem exec

  @auto
  Cenario: CP-08 Ambiente de transcricao quebrado explica a causa provavel
    Dado o ambiente Python existente mas o faster-whisper nao importa
    Quando rodo o doctor
    Entao a mensagem cita o pacote av e a versao a usar

  @auto
  Cenario: CP-09 A linha de comando devolve JSON e codigo de saida coerentes
    Quando rodo node tools/video-doctor.js --json
    Entao a saida e um JSON com os itens e o codigo de saida e 0 so se todos os obrigatorios estiverem ok
