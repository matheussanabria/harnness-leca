# language: pt
# Historia: EP-28.08 (Importar gravacao do disco sem upload)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Importar gravacao do disco

  @auto
  Cenario: CP-01 Mesmo volume vira link fisico
    Dado um video dentro de uma raiz permitida no mesmo volume
    Quando a pessoa o importa
    Entao ele aparece em bruto/ como link fisico e origem.json e gravado

  @auto
  Cenario: CP-02 Outro volume copia com progresso
    Dado um video em outro volume
    Quando a pessoa o importa
    Entao a copia roda em streaming e o progresso sobe ate 100%

  @auto
  Cenario: CP-03 Cancelar a copia
    Dado a copia em andamento
    Quando a pessoa cancela
    Entao a copia parcial e removida e bruto/ fica sem arquivo incompleto

  @auto
  Cenario: CP-04 Fora das raizes
    Dado um caminho fora de HARNESS_VIDEO_IMPORT_ROOTS
    Quando a importacao e pedida
    Entao e recusada e o conteudo nao e lido

  @auto
  Cenario: CP-05 Link que aponta para fora
    Dado um link simbolico dentro da raiz que aponta para fora
    Quando a importacao e pedida
    Entao e recusada

  @auto
  Cenario: CP-06 Arquivo que nao e video
    Dado um arquivo que nao e video
    Quando a importacao e pedida
    Entao e recusada com o motivo

  @auto
  Cenario: CP-07 Nome ja existente
    Dado um nome ja existente em bruto/
    Quando a importacao e pedida
    Entao e recusada com file_exists e o arquivo existente nao muda

  @auto
  Cenario: CP-08 Hash em segundo plano
    Dado a importacao concluida
    Quando o sha256 termina
    Entao origem.json ganha o hash e a fonte ja podia ser usada antes

  @auto
  Cenario: CP-09 Raizes nao configuradas
    Dado HARNESS_VIDEO_IMPORT_ROOTS vazia
    Quando qualquer importacao e pedida
    Entao e recusada com instrucao de configurar

  @manual
  Cenario: CP-10 Tela so com prototipo aprovado
    Dado que a entrada no painel nao tem prototipo aprovado
    Quando se tenta implementar a tela
    Entao a historia nao avanca na tela e a CLI segue valida

  @auto
  Cenario: CP-11 Importacao pelo painel vira job
    Dado um video dentro de uma raiz permitida
    Quando a pessoa pede a importacao pela rota do painel
    Entao um job de importacao entra na fila e o estado do video mostra a origem sem o caminho original

  @auto
  Cenario: CP-12 Erros da rota de importacao
    Dado um caminho fora das raizes, um nome existente ou a importacao desligada
    Quando a rota de importacao e chamada
    Entao a resposta traz o codigo certo e, fora das raizes, a lista de pastas permitidas

  @auto
  Cenario: CP-13 Migracao aceita o tipo import
    Dado um banco com jobs gravados antes da migracao 028
    Quando a migracao roda
    Entao os jobs continuam la e a tabela aceita o tipo import

  @manual
  Cenario: CP-14 Importar pela tela
    Dado a live de 2 h no disco, dentro de uma pasta permitida
    Quando a pessoa importa pelo cartao Importar do disco
    Entao ve o link ou a copia com progresso e depois Verificado
