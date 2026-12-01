# language: pt
# Historia: US-1796092069835-23752 (Push da main sem bloqueio por teste instavel)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Enviar a main sem falso bloqueio no pre-push

  @auto
  Cenario: CP-15 Nome do projeto no celular mais estreito
    Dado a barra superior com os quatro motores em 320 px
    Quando abro a pagina inicial
    Entao o botao do projeto tem pelo menos 70 px ou mostra o nome inteiro

  @auto
  Cenario: CP-10 O teste do diagrama confere o diagrama recem criado
    Dado um diagrama anterior aberto na tela
    Quando um diagrama de outro tipo e criado
    Entao o teste so confere depois que o editor mostra o novo diagrama

  @auto
  Cenario: CP-16 O foco do teclado sobrevive ao redesenho do painel de keyframes
    Dado o foco em um keyframe, em um rotulo de camada ou em um campo do inspetor
    Quando a pre-visualizacao envia a arvore de camadas e o painel e redesenhado
    Entao o foco continua no mesmo controle

  @auto
  Cenario: CP-17 Devolver o foco nao desfaz a selecao feita no canvas
    Dado o foco no rotulo de uma camada
    Quando seleciono outro elemento no canvas
    Entao o painel mostra a nova camada selecionada

  @auto
  Cenario: CP-18 Remover um keyframe pelo teclado mantem o foco no painel
    Dado o foco em um keyframe
    Quando pressiono Delete
    Entao o foco vai para o keyframe que ficou selecionado

  @manual
  Cenario: CP-90 Suite completa pelo hook
    Dado a maquina do dono com o servidor local ligado
    Quando o pre-push roda a suite com 4 arquivos por vez
    Entao nenhum teste falha
