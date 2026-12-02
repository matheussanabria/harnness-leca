# language: pt
# Historia: EP-22.05 (Aba Projetos: tabela, cards, busca e filtros)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/projetos-page.test.js.
Funcionalidade: Achar e abrir qualquer projeto numa lista com filtros

  @auto
  Cenario: CP-01 Rota, menu, registro de tela e sem emoji
    Dado o servidor e os arquivos novos da aba
    Quando peco /projetos e leio o menu e o registro de telas
    Entao a pagina abre com o menu lateral, "Projetos" vem logo depois de "Inicio", a tela "projetos" esta registrada e nao ha emoji

  @auto
  Cenario: CP-02 Tabela com aria-sort, ate 3 tags e "+N"
    Dado projetos com tags, revisoes pendentes e um slug com HTML
    Quando desenho a tabela
    Entao so a coluna ordenada tem aria-sort ativo, aparecem 3 tags e a pilula "+N", "em dia" ou "N pendentes", e o HTML do slug sai escapado

  @auto
  Cenario: CP-03 Cards com os mesmos dados e botao Abrir
    Dado os mesmos projetos
    Quando desenho os cards
    Entao cada card traz categoria com icone e texto, tags, numeros, revisoes, Abrir e o menu com acoes desabilitadas e rotuladas

  @auto
  Cenario: CP-04 Filtros: categoria em radiogroup, tags com contagem e esmaecidas
    Dado categoria Pessoal e a tag gtd escolhidas
    Quando desenho o painel e a linha de filtros ativos
    Entao a categoria e um radiogroup com aria-checked, as tags tem aria-pressed, a tag sem resultado fica esmaecida e visivel e ha "Limpar filtros"

  @auto
  Cenario: CP-05 Estados: carregando, vazio, erro e metadado invalido
    Dado cada situacao da lista
    Quando desenho o estado
    Entao ha esqueleto, vazio por filtro com "Limpar filtros", vazio total, erro com "Tentar de novo" mantendo os filtros escolhidos e o aviso de metadados invalidos

  @auto
  Cenario: CP-06 Contador "Mostrando N de M projetos"
    Dado N projetos visiveis de M
    Quando monto o texto
    Entao o texto concorda em numero e a regiao e viva (aria-live polite)

  @auto
  Cenario: CP-07 Estado de tela salvo e restaurado
    Dado um estado salvo, um estado invalido e nenhum estado
    Quando restauro
    Entao o salvo volta igual, o invalido volta ao padrao, a primeira visita abre em tabela e "sem categoria" vai como texto vazio

  @auto
  Cenario: CP-08 Abrir seleciona o projeto e navega; alteracao nao salva nao perde nada
    Dado a lista de projetos e o armazenamento de selecao
    Quando abro um projeto, com e sem alteracao nao salva
    Entao a selecao e feita e a navegacao vai para /?p=slug; com alteracao nao salva nada muda e a mensagem explica

  @auto
  Cenario: CP-09 Seletor do cabecalho volta a ter "Ver todos os projetos"
    Dado o painel do seletor
    Quando desenho o painel
    Entao ha o link para /projetos

  @auto
  Cenario: CP-10 Navegador: filtrar, F5, abrir, 320 px e gaveta
    Dado o servidor real numa raiz temporaria e Chrome
    Quando filtro por Pessoal e uma tag, recarrego, abro um projeto e redimensiono
    Entao o estado volta apos F5, abrir leva a /?p=slug, nao ha rolagem horizontal em 320 px e a gaveta abre no celular

  @manual
  Cenario: CP-11 Leitor de tela anuncia o contador e a ordem do teclado
    Dado a aba aberta com leitor de tela
    Quando filtro e navego so com o teclado
    Entao o contador e anunciado e a ordem de tab e busca, categoria, tags, arquivados, limpar e lista
