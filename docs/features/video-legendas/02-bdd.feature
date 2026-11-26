# language: pt
# Historia: EP-27.06 (Camada de legenda captions@1 com PNG e alfa)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Os cenarios da pagina de render (PNG com alfa, zona segura) entram depois da aprovacao do prototipo.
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
