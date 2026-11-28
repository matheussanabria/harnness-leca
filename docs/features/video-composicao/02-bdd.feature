# language: pt
# Historia: EP-27.07 (Composicao e render do video final)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# CP-01 a CP-10: nucleo pela linha de comando. CP-11 a CP-18: fila de jobs, envio e download.
Funcionalidade: Video final com cortes, legenda e som

  @auto
  Cenario: CP-01 Cortes na grade de quadros e palavras acompanhando
    Dado trechos mantidos em milissegundos
    Quando converto para quadros do video de saida
    Entao os trechos caem na grade, ficam dentro da fonte e as palavras vao para a nova linha do tempo
    E uma palavra fora dos trechos some e a que atravessa a borda e aparada

  @auto
  Cenario: CP-02 Imagem e som cortados pelos mesmos intervalos
    Quando monto o plano do ffmpeg
    Entao video e audio usam a mesma expressao de corte e o audio e dividido em pedacos de um quadro
    E os caminhos vao como argumentos, com espaco e acento, sem shell

  @auto
  Cenario: CP-03 Lista de legendas
    Dado a tabela de estados da legenda
    Quando monto a lista do ffmpeg
    Entao cada imagem tem a duracao do estado e a taxa de quadros declarada
    E nomes de imagem fora do padrao sao recusados

  @auto
  Cenario: CP-04 O que nao existe e recusado antes do ffmpeg
    Quando o pedido usa corte automatico, telas sobrepostas ou perfil de estilo
    Entao recebo o erro com codigo e nada roda
    E a linha de comando sem o estilo da legenda lista os tres estilos e pede a escolha

  @auto
  Cenario: CP-05 Corte exato com som no lugar
    Dado um video de tres cores com um bipe
    Quando removo o trecho do meio
    Entao o primeiro quadro depois do corte e da cor certa, sem quadro a mais nem a menos
    E o bipe fica no tempo novo e a duracao e a esperada

  @auto
  Cenario: CP-06 Legenda no quadro exato
    Dado palavras depois dos cortes
    Quando gero o video com legenda
    Entao a legenda aparece e some no quadro previsto, sobre o video

  @auto
  Cenario: CP-07 Cancelar, limite de tempo e falha
    Quando o render e cancelado, passa do tempo ou o ffmpeg falha
    Entao recebo cancelled, render_timeout ou ffmpeg_failed e nao sobra arquivo pela metade
    E resultados anteriores nunca sao substituidos: final.mp4, final-2.mp4, ...

  @auto
  Cenario: CP-08 Musica e volume
    Dado uma trilha curta e um video sem som
    Quando gero o video
    Entao a musica entra em laco sem encurtar o video e o volume sobe com a normalizacao
    E um video sem som e sem musica continua sem faixa de audio

  @auto
  Cenario: CP-09 Enquadramento
    Dado um video horizontal
    Quando uso cover ou contain
    Entao cover corta com aviso e contain mantem a imagem inteira com barras

  @auto
  Cenario: CP-10 Pasta dos projetos
    Quando HARNESS_PROJECTS_DIR esta definida
    Entao os comandos de video usam essa pasta, como o servidor, e funcionam em worktrees

  @auto
  Cenario: CP-11 Um job por projeto
    Quando uso a fila ou as rotas de video
    Entao um job roda por projeto e o proximo comeca quando ele termina

  @auto
  Cenario: CP-12 Cancelamento e tempo limite
    Quando uso a fila ou as rotas de video
    Entao jobs na fila ou rodando podem ser cancelados e cada job tem o proprio tempo limite

  @auto
  Cenario: CP-13 Limpeza
    Quando uso a fila ou as rotas de video
    Entao so arquivos pela metade e antigos sao removidos, nunca um video pronto

  @auto
  Cenario: CP-14 Envio
    Quando uso a fila ou as rotas de video
    Entao o arquivo vai direto para o disco conforme o tipo e nunca substitui outro

  @auto
  Cenario: CP-15 Envio recusado
    Quando uso a fila ou as rotas de video
    Entao caminho que sai da pasta, outro tipo, arquivo grande ou vazio e origem estranha sao recusados

  @auto
  Cenario: CP-16 Pedido de render
    Quando uso a fila ou as rotas de video
    Entao um pedido invalido e recusado antes de entrar na fila

  @auto
  Cenario: CP-17 Portao HTTP
    Quando uso a fila ou as rotas de video
    Entao consulta e cancelamento passam pelo portao e ficam dentro do projeto

  @auto
  Cenario: CP-18 Render pelo servidor
    Quando uso a fila ou as rotas de video
    Entao com ffmpeg real, envio, job e download com intervalos funcionam sem expor caminhos
