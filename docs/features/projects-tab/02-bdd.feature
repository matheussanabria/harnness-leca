# language: pt
# Historias: EP-22.05 (Aba Projetos: tabela, cards, busca e filtros) e EP-22.06 (classificar pela tela)
# Convencao: CP-01 a CP-11 em tests/projetos-page.test.js; CP-12 a CP-21 em tests/projetos-classify.test.js, tests/project-meta-cli.test.js e tests/overview.test.js.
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
    Entao cada card traz categoria com icone e texto, tags, numeros, revisoes, Abrir e o menu "..." (as acoes passam a funcionar na 22.06, cenario CP-12)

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

  @auto
  Cenario: CP-12 Menu "..." com Classificar, Fixar e Arquivar conforme o estado
    Dado projetos fixado, arquivado e comum, um deles com HTML no nome
    Quando desenho o menu de cada um
    Entao ha Classificar, Fixar ou Desafixar e Arquivar ou Desarquivar, habilitados, com o nome do projeto escapado

  @auto
  Cenario: CP-13 Regras do dialogo: tags e categoria
    Dado tags digitadas com maiusculas, repetidas, vazias, longas demais e alem de 8
    Quando adiciono cada uma e valido a categoria
    Entao a tag sai em minusculas e sem duplicata, cada limite explica o motivo, e categoria vazia vale "sem categoria" mas fora da taxonomia e recusada

  @auto
  Cenario: CP-14 Salvar atualiza lista, contagens e seletor sem recarregar
    Dado o servidor aceitando a gravacao
    Quando salvo categoria, tags, fixado e arquivado
    Entao o corpo enviado traz os quatro campos, a lista nova traz os valores gravados, as contagens de faceta mudam e o seletor mostra o projeto em Fixados

  @auto
  Cenario: CP-15 Erro de validacao aparece no campo e nao perde o digitado
    Dado o servidor recusando uma tag ou a categoria
    Quando salvo
    Entao a mensagem fica no campo certo, o rascunho continua intacto e nada foi aplicado a lista

  @auto
  Cenario: CP-16 Falha de rede ou de gravacao mantem tudo e oferece tentar de novo
    Dado uma falha de rede e depois um erro 500 e depois um 403
    Quando salvo e tento de novo
    Entao cada falha mostra o texto dentro do dialogo, o rascunho fica igual, "Tentar de novo" aparece e a nova tentativa grava

  @auto
  Cenario: CP-17 Seed grava so onde nao ha categoria e nunca toca nas tags
    Dado uma pasta temporaria com projetos sem categoria, com categoria, com arquivo invalido e fora da tabela
    Quando rodo seed sem --yes, com --dry-run e com --yes, duas vezes
    Entao as duas primeiras nada gravam, a terceira preenche so os sem categoria, as tags ficam iguais e a segunda aplicacao nao muda nada

  @auto
  Cenario: CP-18 Tabela do seed traz as decisoes aceitas e so categorias da taxonomia
    Dado o arquivo tools/lib/project-meta-seed.json
    Quando leio a tabela
    Entao plataforma, openlab-2, lovable e cerebro-digital estao em plataforma-ia, inbox fica sem categoria, saude-dispensacao-legado esta em trabalho e nenhuma categoria esta fora da taxonomia

  @auto
  Cenario: CP-19 Visao geral sem o campo de busca morto
    Dado o codigo da Visao geral
    Quando procuro OV.query e SORT_FIELDS
    Entao nao ha referencias, e o campo query continua no registro de telas

  @auto
  Cenario: CP-20 Navegador: classificar, fixar, F5, foco e teclado
    Dado o servidor real numa raiz temporaria e Chrome
    Quando classifico um projeto so com o teclado, fixo outro, recarrego e abro o seletor
    Entao o dialogo abre e fecha com Esc, o foco volta ao botao do menu, os dados persistem em project-meta.json, o seletor lista o fixado e nao ha rolagem horizontal em 320 px

  @manual
  Cenario: CP-21 Leitor de tela anuncia erros do dialogo e a ordem do teclado
    Dado o dialogo aberto com leitor de tela
    Quando provoco uma tag longa e uma falha de gravacao
    Entao cada erro e anunciado, a ordem de tab e categoria, tags, sugestoes, fixar, arquivar, cancelar e salvar, e o foco volta ao botao "..."
