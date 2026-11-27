# language: pt
# Historia: EP-27.06 (Camada de legenda captions@1 com PNG e alfa)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Prototipo aprovado em 2026-11-27: os tres estilos ficam disponiveis e o usuario escolhe um ao gerar.
Funcionalidade: Legendas palavra por palavra

  @auto
  Cenario: CP-01 Montar captions@1 a partir das palavras
    Dado palavras com tempo em milissegundos
    Quando monto as legendas
    Entao saem em captions@1 valido com 2 linhas, 22 letras por linha e posicao embaixo
    E entrada invalida e recusada com o codigo invalid_captions

  @auto
  Cenario: CP-02 No maximo duas linhas
    Dado um texto longo e uma palavra maior que a linha
    Quando divido em paginas
    Entao nenhuma pagina tem mais de duas linhas
    E so uma palavra sozinha pode passar do limite de letras
    E nenhuma palavra se perde nem muda de ordem

  @auto
  Cenario: CP-03 Quebrar na pausa e no fim da frase
    Quando ha uma pausa de 600 ms ou o fim de uma frase
    Entao uma nova pagina comeca

  @auto
  Cenario: CP-04 Linha do tempo de estados
    Quando monto os estados
    Entao eles sao contiguos, o destaque fica na palavra ate a proxima comecar
    E a tela fica limpa nas pausas longas

  @auto
  Cenario: CP-05 Palavras sobrepostas
    Dado palavras sobrepostas ou que comecam juntas
    Quando monto os estados
    Entao nenhum estado se sobrepoe nem fica vazio

  @auto
  Cenario: CP-06 Uma imagem por mudanca
    Dado um reel de 60 s com 150 palavras
    Quando coloco os estados na grade de quadros
    Entao sao entre 150 e 200 imagens, e nao 1800 quadros

  @auto
  Cenario: CP-07 Os tres estilos
    Quando escolho yellow, box ou band
    Entao a legenda e aceita
    E estilo, fonte, tamanho ou chave fora da lista sao recusados com o caminho

  @auto
  Cenario: CP-08 Conferir o pedido antes de abrir o navegador
    Quando falta o estilo, o tamanho nao e 9:16 ou ha imagens demais
    Entao recebo o erro com codigo e nenhum navegador abre

  @auto
  Cenario: CP-09 Transparencia e zona segura em cada estilo
    Quando gero as legendas
    Entao o PNG tem fundo transparente, texto opaco dentro da zona segura e a cor de destaque do estilo

  @auto
  Cenario: CP-10 Uma imagem por mudanca
    Quando gero as legendas
    Entao a tabela estados.json e contigua e as pausas nao tem imagem
    E so os arquivos antigos gerados pelo proprio render sao substituidos

  @auto
  Cenario: CP-11 Linha larga e encolhida
    Dado o maior tamanho, maiusculas e palavras largas
    Quando gero as legendas
    Entao o texto continua dentro da zona segura

  @auto
  Cenario: CP-12 Fonte que nao carrega
    Quando a fonte escolhida nao carrega
    Entao recebo font_unavailable e nada e gravado como pronto

  @auto
  Cenario: CP-13 O motion continua opaco
    Quando o motion captura um quadro
    Entao o fundo transparente so e usado quando pedido
