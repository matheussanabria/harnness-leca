# language: pt
# Historia: EP-21.14 (Painel de acoes do diagrama Mermaid)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Montar diagramas Mermaid sem escrever codigo

  @auto
  Cenario: CP-01 Os formularios leem os elementos do codigo
    Dado um diagrama de sequencia ou ER aberto
    Quando abro uma acao do painel
    Entao as listas de participantes ou de entidades vem do texto atual, na ordem do codigo

  @auto
  Cenario: CP-02 Sequencia: participante, mensagem e nota
    Dado um diagrama de sequencia
    Quando adiciono participante, mensagem (chamada, resposta, assincrona, falha) e nota
    Entao cada uma entra no lugar certo, com apelido quando o nome nao e uma palavra simples e ponto e virgula protegido

  @auto
  Cenario: CP-03 Sequencia: bloco alt, loop, opt ou par
    Dado um diagrama de sequencia com mensagens e blocos
    Quando envolvo os ultimos itens em um bloco
    Entao mensagens, notas e blocos inteiros contam como um item, o alt pode ter else e os blocos podem ficar um dentro do outro

  @auto
  Cenario: CP-04 ER: entidade, atributo e relacionamento em portugues
    Dado um diagrama ER
    Quando adiciono entidade, atributo e relacionamento
    Entao as cardinalidades vem de perguntas em portugues, nomes com espaco ganham aspas e atributos sem acento sao ajustados com aviso

  @auto
  Cenario: CP-05 Rotulos com acento e caracteres especiais saem entre aspas
    Dado rotulos com acento, parenteses e aspas
    Quando uma acao os escreve
    Entao o Mermaid aceita o texto resultante

  @auto
  Cenario: CP-06 Cada acao diz o que mudou e o que significa
    Dado qualquer acao com sucesso
    Quando ela termina
    Entao devolve as linhas alteradas do novo texto e uma explicacao em portugues da sintaxe escrita

  @auto
  Cenario: CP-07 Valores invalidos nao mudam nada
    Dado um valor vazio, repetido ou inexistente
    Quando executo a acao
    Entao recebo uma mensagem clara e o texto continua igual

  @auto
  Cenario: CP-08 O texto resultante e valido e a edicao a mao continua valendo
    Dado um diagrama montado so com acoes
    Quando valido no Mermaid real, e edito o texto a mao entre duas acoes
    Entao todos os passos sao validos e a acao seguinte le o texto editado

  @auto
  Cenario: CP-09 So sequencia e ER tem painel
    Dado fluxograma, classes, estados e gantt
    Quando abro o editor
    Entao o painel nao aparece e o texto segue como unica forma de edicao

  @auto
  Cenario: CP-10 Painel no navegador
    Dado a aba Diagramas aberta em um diagrama de sequencia e em um ER
    Quando uso so o painel
    Entao vejo o codigo aparecer, a linha inserida destacada e a explicacao, e um Ctrl+Z desfaz a acao, no mesmo historico da digitacao

  @manual
  Cenario: CP-11 Aceite da pessoa
    Dado o painel pronto
    Quando monto uma sequencia e um ER sem digitar codigo
    Entao entendo o que cada linha significa