# language: pt
# Historia: EP-27.09 (Ferramentas de agente, skill e ponto de aprovacao)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Ajuste do video pelo agente e aprovacao humana

  @auto
  Cenario: CP-01 Trechos
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao tirar, devolver e converter um trecho do video pronto funciona

  @auto
  Cenario: CP-02 Lista permitida
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao ferramenta desconhecida e propriedade fora da lista sao recusadas sem gravar

  @auto
  Cenario: CP-03 Corte por texto
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao o corte muda o contrato e as legendas acompanham com o mesmo estilo

  @auto
  Cenario: CP-04 Ajuste recusado
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao os arquivos ficam como estavam

  @auto
  Cenario: CP-05 Aprovacao
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao so um video conferido, sem mudanca e nao reprovado e aprovado

  @auto
  Cenario: CP-06 So uma pessoa aprova
    Quando o agente ou a pessoa usa as ferramentas de video
    Entao o comando recusa rodar sem terminal interativo

  @manual
  Cenario: CP-07 Pedido pelo chat
    Dado a skill video-editor em um chat do projeto
    Quando peco para tirar um trecho do video e aprovo no terminal
    Entao recebo a nova saida com a conferencia e a aprovacao fica registrada
