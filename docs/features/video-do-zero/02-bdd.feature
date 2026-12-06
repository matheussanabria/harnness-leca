# language: pt
# Historia: EP-30.01 (ADR e contrato video-scenes@1)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Contrato de cenas do video

  @auto
  Cenario: CP-01 Documento valido
    Dado um documento com 6 cenas validas
    Quando o validador roda
    Entao aceita e devolve a duracao total

  @auto
  Cenario: CP-02 Bloco desconhecido
    Dado uma cena com tipo de bloco que nao existe
    Quando o validador roda
    Entao rejeita e aponta o caminho do tipo

  @auto
  Cenario: CP-03 Duracao acima do teto
    Dado cenas que somam mais de 60000 ms
    Quando o validador roda
    Entao rejeita informando o total e o limite

  @auto
  Cenario: CP-04 Texto inseguro
    Dado um texto com marcacao, link ou script
    Quando o validador roda
    Entao rejeita

  @auto
  Cenario: CP-05 Ids repetidos
    Dado duas cenas com o mesmo id
    Quando o validador roda
    Entao rejeita na segunda

# Historia: EP-30.02 (Perfil de estilo)
Funcionalidade: Perfil de estilo do video

  @auto
  Cenario: CP-06 Preset valido e contraste
    Dado o preset editorial
    Quando o perfil e validado
    Entao passa e todo par de cor cumpre o contraste minimo

  @auto
  Cenario: CP-07 Contraste baixo
    Dado um perfil com texto cinza claro sobre creme
    Quando o perfil e validado
    Entao reprova e aponta o par de cores

  @auto
  Cenario: CP-08 Token de fundo inexistente
    Dado uma cena com fundo bg-z
    Quando o documento e validado contra o perfil
    Entao rejeita citando bg-z

  @auto
  Cenario: CP-09 Fontes abertas
    Dado o preset editorial
    Quando o endereco das fontes e montado
    Entao traz as tres familias do perfil e so nomes de licenca aberta

# Historia: EP-30.03 (Blocos animados, lote 1)
Funcionalidade: Blocos animados do video

  @auto
  Cenario: CP-10 Blocos passam no validador do motion
    Dado cada um dos cinco blocos com props validas
    Quando o bloco gera html e trilhas
    Entao as trilhas passam no validador do motion@1 sem trilha orfa

  @auto
  Cenario: CP-11 Determinismo
    Dado o mesmo bloco e os mesmos props
    Quando gera duas vezes
    Entao a saida e identica

  @auto
  Cenario: CP-12 Palavras da legenda
    Dado uma legenda de 5 palavras em 2000 ms sem tempos
    Quando gera
    Entao cada palavra comeca em multiplos iguais da duracao da cena

  @auto
  Cenario: CP-13 Texto escapado
    Dado um texto com marcacao HTML
    Quando o bloco gera
    Entao o texto sai escapado e nenhum elemento novo aparece

  @auto
  Cenario: CP-14 Texto longo dentro da area segura
    Dado o texto mais longo permitido de cada bloco
    Quando renderizado em navegador real
    Entao nada passa da area segura nem estoura a propria caixa

# Historia: EP-30.04 (Compilador de cenas)
Funcionalidade: Compilador de cenas

  @auto
  Cenario: CP-15 Cenas viram tela e timeline validas
    Dado seis cenas validas
    Quando o compilador roda
    Entao a tela e a timeline passam nos validadores e a duracao e a soma das cenas

  @auto
  Cenario: CP-16 Determinismo
    Dado o mesmo documento
    Quando compila duas vezes
    Entao os dois resultados sao identicos

  @auto
  Cenario: CP-17 Orcamento de trilhas
    Dado cenas que juntas pedem mais de 200 trilhas
    Quando compila
    Entao falha dizendo a primeira cena que passa do limite e a contagem

  @auto
  Cenario: CP-18 Cenas em ordem no player
    Dado o video gravado no armazenamento
    Quando o player percorre o tempo em um navegador real
    Entao mostra as cenas em ordem, uma de cada vez

  @auto
  Cenario: CP-19 Corte seco com troca de fundo
    Dado duas cenas seguidas com fundos diferentes
    Quando o player passa no instante da troca
    Entao o quadro antes e o depois tem fundos diferentes e nao existe quadro intermediario

  @auto
  Cenario: CP-20 Editar o texto recompila
    Dado um video gravado
    Quando a pessoa edita o texto de uma cena na fonte
    Entao a tela, a timeline e a fonte mudam e o historico ganha uma versao

# Historia: EP-30.05 (Roteiro e cenas pelo agente, com aprovacao)
Funcionalidade: Roteiro e cenas pelo agente

  @auto
  Cenario: CP-21 Propor roteiro nao grava cenas
    Dado um prototipo sem video
    Quando o agente propoe um roteiro
    Entao so o roteiro e guardado, a pessoa recebe a pergunta de aprovacao e nada e compilado

  @auto
  Cenario: CP-22 Sem aprovacao nao grava
    Dado um roteiro aguardando aprovacao
    Quando o agente tenta gravar as cenas, mesmo depois de uma resposta que nao e aprovacao
    Entao a gravacao e recusada com o motivo e nada e escrito

  @auto
  Cenario: CP-23 Documento invalido volta com o caminho do erro
    Dado um roteiro aprovado
    Quando o agente grava cenas com um bloco desconhecido
    Entao recebe o caminho do erro, nada e gravado e o documento corrigido e aceito

  @auto
  Cenario: CP-24 Roteiro aprovado e cenas validas viram tela e timeline
    Dado um roteiro aprovado
    Quando o agente grava as cenas com os ids do roteiro
    Entao a fonte, a tela e a timeline sao gravadas

  @auto
  Cenario: CP-25 Desfazer volta a versao anterior do video
    Dado um video gravado e depois ajustado
    Quando a pessoa desfaz
    Entao a fonte e a duracao voltam ao estado anterior

# Historia: EP-30.06 (Primeiro video do zero, sem som - marco 1)
Funcionalidade: Primeiro video do zero

  @auto
  Cenario: CP-26 Do pedido ao video completo
    Dado o pedido de um video e um roteiro de oito cenas
    Quando o roteiro e aprovado pela pessoa e o agente grava as cenas
    Entao a timeline tem 35 s, 1080 por 1920, e a gravacao antes da aprovacao e recusada

  @auto
  Cenario: CP-27 MP4 vertical com a duracao da timeline
    Dado o video gravado
    Quando exporta em MP4 a 30 quadros por segundo
    Entao o arquivo tem 1080 por 1920, 1050 quadros e 35 s dentro de 1 quadro

  @auto
  Cenario: CP-28 Um quadro por cena com o texto da cena
    Dado o video gravado
    Quando a conferencia amostra um quadro no fim de cada cena
    Entao nenhum esta vazio, o texto da cena aparece e o quadro comeca em 0,0 sem margem

  @manual
  Cenario: CP-29 A pessoa assiste e decide
    Dado o MP4 do primeiro video
    Quando a pessoa assiste
    Entao registra o aceite ou a lista de ajustes, que viram historias novas

# Historia: EP-30.08 (Legenda sincronizada com a voz, palavra a palavra)
Funcionalidade: Sincronia palavra a palavra

  @auto
  Cenario: CP-30 Cada palavra entra no instante em que e falada
    Dado uma cena com legenda e a voz local
    Quando a sincronia roda
    Entao cada palavra recebe o inicio ouvido, a cena dura a fala mais a folga, e o inicio da fala bate com o audio

  @auto
  Cenario: CP-31 Texto igual reaproveita a voz
    Dado um texto ja falado
    Quando recompila
    Entao reaproveita o audio e os tempos, e so o texto alterado e falado de novo

  @auto
  Cenario: CP-32 Estouro de 60 s avisa e nao grava
    Dado um roteiro que fala mais de 60 s
    Quando sincroniza
    Entao recusa dizendo quanto passou e quais cenas sao as mais longas, sem escrever nada

  @auto
  Cenario: CP-33 A cena nunca fica menor que seus blocos
    Dado uma fala muito curta numa cena com texto digitado
    Quando a sincronia roda
    Entao a cena cresce ate os blocos terminarem e o compilador nao avisa que nao cabem

  @auto
  Cenario: CP-34 Voz padrao e a faber-medium
    Dado Piper, o modelo faber-medium e o ffmpeg instalados
    Quando uma voz e criada sem escolher motor
    Entao a narracao usa piper faber-medium, e com SSML continua no SAPI

  @auto
  Cenario: CP-35 Sem o que a voz padrao precisa, cai no SAPI
    Dado que falta o ffmpeg, o ambiente Python ou o modelo
    Quando uma voz e criada sem escolher motor
    Entao usa o SAPI e informa o motivo

  @auto
  Cenario: CP-36 O doctor mostra as vozes como opcionais
    Dado Piper e Kokoro ausentes
    Quando o doctor roda
    Entao mostra os dois como opcionais, com a dica de instalacao, e nao falha

# Historia: EP-30.18 (F4b, musica no MP4 com ducking, fades e licenca)
Funcionalidade: Musica da pessoa no video

  @auto
  Cenario: CP-37 Musica sem licenca e recusada com o caminho do campo
    Dado uma musica sem licence no pedido de exportacao
    Quando valida
    Entao recusa com music.licence e nenhuma musica entra no mix

  @auto
  Cenario: CP-38 O ducking cai dentro das janelas de fala do timing@1
    Dado voz com timing@1 e uma musica da pasta de musica
    Quando mixa
    Entao a musica fica abaixo pela profundidade pedida so dentro das janelas de fala, com ataque e soltura

  @manual
  Cenario: CP-39 O benchmark de 20 s com musica segue o alvo medido
    Dado o benchmark exportado com voz e uma trilha sintetica
    Quando mede
    Entao nao ha silencio acima de 0,8 s, o fade final e de 1 s e o loudness fica em -16 LUFS

  @auto
  Cenario: CP-40 Nenhum arquivo de musica fica no repositorio
    Dado a exportacao com musica
    Quando o repositorio e inspecionado
    Entao a pasta de musica fica fora dele, e caminhos absolutos nao aparecem no mix nem nos erros

# Historia: EP-30.20 (narracao e musica no app; CP-41 a CP-49 correspondem aos CP-01 a CP-09 da historia)
Funcionalidade: Narrar pelo chat e exportar com som pela tela

  @auto
  Cenario: CP-41 Cada cena com texto ganha voz e tempos
    Dado um video de cenas com roteiro aprovado
    Quando a narracao e pedida
    Entao cada cena com texto ganha audio e tempos, e a duracao segue a fala

  @auto
  Cenario: CP-42 Roteiro nao aprovado nao e narrado
    Dado um roteiro nao aprovado
    Quando o agente chama video_narrate
    Entao e recusado e nada e escrito

  @auto
  Cenario: CP-43 Uma narracao por projeto
    Dada uma narracao em andamento
    Quando outra e pedida no mesmo projeto
    Entao e recusada com mensagem clara

  @auto
  Cenario: CP-44 Falha de voz ou transcricao nao altera o video
    Dada uma falha de voz ou transcricao
    Quando a narracao roda
    Entao o estado mostra o erro sem caminho absoluto e o video fica como estava

  @auto
  Cenario: CP-45 A pasta de musica lista so nomes relativos
    Dada a pasta de musica
    Quando listada
    Entao vem so nomes relativos de WAV

  @manual
  Cenario: CP-46 MP4 exportado pela tela tem voz e musica
    Dado um video narrado
    Quando a pessoa exporta pela tela com audio e musica licenciada
    Entao o MP4 tem voz e musica

  @auto
  Cenario: CP-47 Musica sem licenca impede a exportacao na tela
    Dada uma musica escolhida sem licenca
    Quando a pessoa tenta exportar
    Entao a tela impede e explica

  @auto
  Cenario: CP-48 Tela que nao e video de cenas nao oferece audio
    Dada uma tela que nao e video de cenas
    Quando a exportacao abre
    Entao nao oferece audio

  @manual
  Cenario: CP-49 Do pedido no chat ao video aprovado
    Dado um video pedido no chat
    Quando a pessoa narra e exporta
    Entao assiste e aprova o resultado
