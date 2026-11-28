# language: pt
# Historia: menu lateral (EP-22, antes da 22.05); ver 01-historia-rascunho.md
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Menus do Harness em uma barra lateral recolhivel

  @auto
  Cenario: CP-01 A largura e a altura escolhem o modo
    Dado uma janela do navegador
    Quando a largura passa de 1099 px, fica entre 761 e 1099 px, ate 760 px, ou a altura deitada ate 500 px
    Entao a barra fica completa, em faixa de icones, em barra superior com gaveta, ou em faixa lateral

  @auto
  Cenario: CP-02 O estado recolhido fica salvo no navegador
    Dado a barra completa
    Quando recolho ou expando o menu, mesmo com o armazenamento bloqueado
    Entao a preferencia e lida e gravada sem quebrar a tela

  @auto
  Cenario: CP-03 A barra tem marca, projeto, Paineis, Nesta tela e motores
    Dado uma pagina migrada
    Quando a barra e desenhada
    Entao ha todos os itens de navegacao, um so item atual, icones FontAwesome e nenhum emoji

  @auto
  Cenario: CP-04 As paginas migradas declaram a barra e o Escritorio nao
    Dado as paginas com cabecalho padrao
    Quando olho a marcacao
    Entao cada pagina, menos o Escritorio, opta pela barra lateral e carrega os estilos

  @auto
  Cenario: CP-05 Nenhuma acao do cabecalho se perde
    Dado cada pagina migrada no navegador
    Quando a pagina abre
    Entao vejo a marca, o projeto, os paineis e as acoes e selos da tela dentro da barra

  @auto
  Cenario: CP-06 Recolher persiste apos recarregar
    Dado a barra completa em 1440 px
    Quando recolho o menu e recarrego a pagina
    Entao a faixa de icones continua, com nomes acessiveis, ate eu expandir

  @auto
  Cenario: CP-07 Sem rolagem horizontal
    Dado as paginas migradas em 1440, 1100, 768, 390 e 320 px
    Quando a pagina abre e quando o menu abre
    Entao nada passa da largura da janela

  @auto
  Cenario: CP-08 A gaveta funciona so com o teclado
    Dado o celular em 390 px
    Quando abro a gaveta pelo teclado, percorro com Tab e aperto Esc
    Entao ela abre pela esquerda, prende o foco, fecha e devolve o foco ao botao do menu

  @auto
  Cenario: CP-09 Tablet usa faixa de icones com menu por cima
    Dado uma janela de 768 px
    Quando abro o menu completo
    Entao ele cobre o conteudo sem empurrar, e fecha pelo veu, pelo botao ou por Esc

  @auto
  Cenario: CP-10 Celular deitado usa faixa lateral
    Dado uma janela de 568 por 320 px
    Quando a pagina abre
    Entao ha faixa lateral sem barra superior e o menu completo alcanca todos os itens

  @auto
  Cenario: CP-11 Escolher projeto em tela sem lista leva ao Inicio
    Dado uma tela sem lista de projeto
    Quando abro o seletor com Ctrl+K e escolho um projeto, mesmo o atual
    Entao vou ao Inicio naquele projeto

  @auto
  Cenario: CP-12 Recursos mantem o Ctrl+K do seletor da propria tela
    Dado a tela de Recursos, que ja tem seletor de escopo com Ctrl+K
    Quando aperto Ctrl+K
    Entao o seletor da barra nao disputa o atalho e continua abrindo pelo botao

  @auto
  Cenario: CP-13 O Inicio mantem acoes, Conversar e a troca de projeto
    Dado o Inicio no celular e no desktop
    Quando uso o menu, o botao Conversar e o seletor de projeto
    Entao as acoes disparam, a gaveta fecha e o projeto troca sem sair da tela

  @auto
  Cenario: CP-14 O cabecalho atual e a reserva
    Dado o modulo da barra lateral indisponivel
    Quando a pagina abre
    Entao vejo o cabecalho atual com a navegacao e as acoes

  @auto
  Cenario: CP-15 Toque e movimento reduzido
    Dado o menu aberto no celular, com movimento reduzido ligado
    Quando meco os alvos e olho as animacoes
    Entao os alvos tem pelo menos 44 px e nada se anima

  @auto
  Cenario: CP-16 O painel de hosts continua usavel dentro do menu
    Dado o painel de hosts aberto dentro da gaveta
    Quando olho a posicao e aperto Esc
    Entao o painel fica dentro da janela e Esc fecha so o painel

  @manual
  Cenario: CP-17 Aparelho real
    Dado um celular e um tablet de verdade
    Quando uso o menu em pe, deitado e com o teclado aberto, e com leitor de tela
    Entao areas seguras, toque, rolagem e anuncios se comportam bem nos temas claro e escuro

  @manual
  Cenario: CP-18 Studio, Scrum 360 e conversa com a barra
    Dado o Inicio com conversas e arquivos reais
    Quando abro Studio, Scrum e Projeto 360, Conversar, Celular e o painel de hosts
    Entao nenhuma area fica coberta pela barra nem cortada

  @auto
  Cenario: CP-19 No editor de diagramas o menu comeca recolhido
    Dado a barra completa salva como preferencia
    Quando abro a tela de diagramas em desktop
    Entao o menu fica em faixa de icones, posso expandi-lo, e a preferencia das outras telas nao muda
