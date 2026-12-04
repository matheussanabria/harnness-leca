# language: pt
Funcionalidade: Agentes persistentes (EP-33.01, 33.04, 33.05)

  # 33.01 - verificados no repositorio harness-dai

  @manual
  Cenario: CP-01 agentes v2 continuam validos e exportam igual
    Dado os agentes atuais no contrato 2
    Quando rodo a validacao e a exportacao do DAI
    Entao o resultado e o mesmo de antes da mudanca

  @manual
  Cenario: CP-02 agente v3 completo e valido
    Dado um agente de exemplo no contrato 3 com modelo, reserva, permissoes, orcamento e rotinas
    Quando rodo o validador
    Entao nao ha erro

  @manual
  Cenario: CP-03 permissao perigosa liberada e recusada
    Dado um agente v3 com publicar, pagar ou commit como "allow"
    Quando rodo o validador
    Entao ha um erro que cita o campo

  @manual
  Cenario: CP-04 campo v3 em agente v2 e recusado
    Dado um agente no contrato 2 com bloco de orcamento
    Quando rodo o validador
    Entao ha um erro que cita o campo

  # 33.04

  @auto
  Cenario: CP-05 memoria do agente fica no projeto onde foi gravada
    Dado o agente "frontend-engineer" e os projetos A e B
    Quando gravo um item para o agente no projeto A
    Entao o item aparece no projeto A
    E nao aparece no projeto B

  @auto
  Cenario: CP-06 mesmo nome em dois projetos nao colide
    Dado um item do agente no projeto A
    Quando gravo um item com o mesmo nome no projeto B
    Entao cada projeto mantem o seu texto

  @auto
  Cenario: CP-07 segredo e recusado
    Quando gravo na memoria do agente um texto com uma chave de acesso
    Entao a gravacao e recusada sem repetir o valor
    E nenhum arquivo e criado

  @auto
  Cenario: CP-08 agente desconhecido ou caminho invalido e recusado
    Quando gravo para um agente que nao existe ou com ".." no id
    Entao a gravacao e recusada e nenhum arquivo e criado

  @auto
  Cenario: CP-09 a pasta de memoria nao cria nem sobrepoe agente
    Dado o "frontend-engineer" definido no DAI e com memoria no projeto
    Quando as camadas do projeto sao resolvidas
    Entao ele aparece uma vez, da camada DAI, com a definicao do manifest

  # 33.05

  @auto
  Cenario: CP-10 licao pendente nao cruza projetos
    Dado uma licao proposta no projeto A
    Quando recupero a memoria do agente no projeto B
    Entao a licao nao aparece

  @auto
  Cenario: CP-11 licao aprovada vale em outro projeto
    Dado uma licao pendente do projeto A
    Quando a pessoa aprova o texto editado
    Entao o projeto B recupera exatamente esse texto

  @auto
  Cenario: CP-12 licao recusada nao aparece
    Dado uma licao pendente
    Quando a pessoa recusa
    Entao ela fica no historico e nao aparece em nenhum outro projeto

  @auto
  Cenario: CP-13 segredo na edicao e recusado na aprovacao
    Dado uma licao pendente
    Quando a pessoa aprova um texto com segredo
    Entao a aprovacao e recusada e a licao continua pendente

  @auto
  Cenario: CP-14 agente de projeto nao tem oficio
    Dado um agente definido so dentro de um projeto
    Quando proponho uma licao
    Entao a proposta e recusada

  @auto
  Cenario: CP-15 licao ja decidida nao e decidida de novo
    Dado uma licao aprovada ou recusada
    Quando chega outra decisao para ela
    Entao a decisao e recusada

  @manual
  Cenario: CP-16 aprovar e recusar na aba Memoria
    Dado o "frontend-engineer" com duas licoes pendentes
    Quando aprovo uma e recuso a outra na aba Memoria
    Entao a lista de pendentes fica vazia e o historico mostra as duas decisoes

  # 33.19

  @auto
  Cenario: CP-17 busca acha o item com e sem acento
    Dado um item com a palavra "validação"
    Quando busco "validacao"
    Entao o item aparece

  @auto
  Cenario: CP-18 o indice se reconstroi a partir dos arquivos
    Dado itens indexados
    Quando apago o banco e busco de novo
    Entao o resultado e o mesmo

  @auto
  Cenario: CP-19 a busca nao cruza projetos
    Dado itens do agente nos projetos A e B
    Quando busco no projeto A
    Entao nenhum item do projeto B aparece

  @auto
  Cenario: CP-20 alteracao por fora e vista
    Dado um item indexado
    Quando o arquivo e editado ou apagado por fora
    Entao a busca seguinte reflete o arquivo

  @auto
  Cenario: CP-21 a marca essencial fica no arquivo
    Dado um item marcado como essencial
    Quando o indice e reconstruido
    Entao o item continua essencial
