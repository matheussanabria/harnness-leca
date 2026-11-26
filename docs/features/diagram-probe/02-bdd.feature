# language: pt
# Historia: EP-21.06 (Sonda de modelos para diagramas)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Medir quais modelos geram diagramas validos

  @auto
  Cenario: CP-01 Catalogo de cenarios
    Dado o catalogo de diagramas da sonda
    Quando listo os cenarios
    Entao ha os 6 tipos em tamanho pequeno, medio e grande, edicoes com append, acentos, tipo nao suportado e conversa, e os 14 antigos seguem intactos

  @auto
  Cenario: CP-02 O juiz usa o codigo do app
    Dado uma resposta de modelo
    Quando o juiz a avalia
    Entao extrai o bloco com a ponte real, aplica com o applyBlocks real e valida com a validacao real, apontando PARSE_ERROR, WRONG_TYPE, LOST_CONTENT ou TOO_FEW_NODES

  @auto
  Cenario: CP-03 Conteudo preservado e acrescentado
    Dado uma edicao em um diagrama aberto
    Quando o modelo responde com append ou replace
    Entao o que existia precisa continuar ali e o pedido precisa aparecer, sem diferenciar maiusculas

  @auto
  Cenario: CP-04 Um reparo, como no app
    Dado uma resposta com erro de sintaxe
    Quando a sonda pede a correcao
    Entao usa a mesma mensagem que a ilha manda, uma unica vez, e mede a primeira tentativa e a depois do reparo; outros erros nao sao reparados

  @auto
  Cenario: CP-05 Validador no navegador
    Dado o validador da sonda
    Quando valido os 6 tipos
    Entao todos passam (o Node puro recusaria quatro deles) e o erro vem com linha e mensagem

  @auto
  Cenario: CP-06 Relatorio e limiar
    Dado linhas de resultado de varios modelos
    Quando gero o relatorio
    Entao mostra taxa na primeira tentativa e apos reparo por modelo, tipo e tamanho, latencia, tokens, codigos de falha e o veredito contra o limiar fixado antes

  @auto
  Cenario: CP-07 Tokens
    Dado a saida de um modelo do OpenCode
    Quando leio o uso
    Entao os tokens de entrada, saida e raciocinio sao somados dos eventos de fim de passo

  @manual
  Cenario: CP-08 Execucao com modelos reais
    Dado os modelos gratuitos do OpenCode
    Quando rodo a sonda completa com tres repeticoes
    Entao o relatorio fica em context/, a proposta de ordem do harness-diagramas sai dele, e o 9Router so muda com aprovacao e snapshot