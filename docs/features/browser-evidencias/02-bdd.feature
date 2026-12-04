# language: pt
# Historia: EP-31.04 (evidencias da navegacao como artefatos)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Evidencias recuperaveis da automacao de navegador

  @auto
  Cenario: CP-01 Job concluido vira artefato com as evidencias
    Dado um job com screenshot, extracao e download numa pagina local
    Quando ele termina succeeded
    Entao existe um artefato browser.run com os arquivos, result.json e events.log, cada um com hash

  @auto
  Cenario: CP-02 Job parado em login guarda o screenshot da parada
    Dado um job que encontra um campo de senha
    Quando ele termina requires_input
    Entao o artefato contem o screenshot da parada e o estado final

  @auto
  Cenario: CP-03 Job cancelado ou com falha registra o que existir
    Dado um job que falha no segundo passo
    Entao o artefato existe com o que foi produzido ate ali

  @auto
  Cenario: CP-04 Registrar duas vezes nao duplica
    Dado um job ja registrado
    Quando o registro roda de novo
    Entao continua um unico artefato

  @auto
  Cenario: CP-05 Falha no registro nao derruba o job
    Dado o registro de artefatos indisponivel
    Quando o job termina
    Entao o estado do job nao muda e o diario traz o aviso

  @auto
  Cenario: CP-06 O MCP lista e le evidencias sem a interface aberta
    Dado um job terminado e o host sem nenhuma interface conectada
    Quando o agente chama browser_evidence sem arquivo e depois com um nome
    Entao recebe a lista e depois o conteudo, texto cercado

  @auto
  Cenario: CP-07 Nome fora do job e recusado
    Quando o agente pede um arquivo com .. ou com caminho
    Entao a resposta e recusada sem ler o disco

  @auto
  Cenario: CP-08 Imagem grande devolve so caminho e hash
    Dado um screenshot acima do limite
    Quando o agente pede o arquivo
    Entao recebe caminho e hash, sem o conteudo
