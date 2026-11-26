# language: pt
# Historia: EP-22.04 (Seletor de projeto pesquisavel no cabecalho)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Trocar de projeto por um painel de busca

  @auto
  Cenario: CP-01 Setas percorrem a lista
    Dado a lista tem opcoes
    Quando aperto cima e baixo
    Entao a opcao ativa circula e uma lista vazia nao tem opcao ativa

  @auto
  Cenario: CP-02 Atalhos respeitam editores
    Dado o foco esta em um campo, no editor do Studio ou no canvas
    Quando aperto Ctrl+K ou barra
    Entao Ctrl+K abre fora de editor e canvas, e a barra so abre fora de campos de texto

  @auto
  Cenario: CP-03 Painel sem texto mostra grupos
    Dado projetos fixados, recentes, arquivados e o espaco pessoal
    Quando abro o painel
    Entao vejo Fixados, Recentes e Todos, sem arquivados, com o espaco pessoal depois dos projetos

  @auto
  Cenario: CP-04 Busca com destaque
    Dado o painel aberto
    Quando digito parte do nome, da categoria ou de uma tag sem acento
    Entao vejo uma lista unica Resultados com o trecho destacado

  @auto
  Cenario: CP-05 Categoria filtra e busca vazia
    Dado os chips de categoria
    Quando marco uma categoria ou busco algo inexistente
    Entao a lista filtra e o resultado vazio oferece limpar a busca

  @auto
  Cenario: CP-06 A troca passa pela regra da pagina
    Dado uma alteracao nao salva
    Quando escolho outro projeto
    Entao os bloqueadores aparecem, cancelar mantem o projeto e a troca so e forcada apos a escolha

  @auto
  Cenario: CP-07 Sem a API a lista do select funciona
    Dado a API indisponivel
    Quando abro o seletor
    Entao busco por nome na lista do select, sem categorias nem grupos

  @auto
  Cenario: CP-08 Carregando e erro
    Dado a lista carregando ou com falha
    Quando olho o painel
    Entao vejo o esqueleto ou o aviso com Tentar de novo, mantendo a lista

  @auto
  Cenario: CP-09 Acessibilidade e escape
    Dado dados hostis de um projeto
    Quando o painel e desenhado
    Entao ha papeis de combobox e regiao viva, os dados saem escapados, sem rodape e sem emoji

  @auto
  Cenario: CP-10 As paginas adotam o seletor
    Dado as paginas com selecao de projeto
    Quando leio o HTML e os modulos
    Entao o select declara o seletor, o estilo e carregado e cada arquivo tem menos de 300 linhas

  @auto
  Cenario: CP-11 Troca so com teclado no navegador
    Dado a pagina inicial
    Quando aperto Ctrl+K, digito tre e Enter
    Entao o projeto muda em menos de 5 segundos

  @auto
  Cenario: CP-12 Setas, chips, Esc e foco no navegador
    Dado o painel aberto
    Quando navego, filtro e aperto Esc
    Entao o foco volta ao botao e o editor do Studio mantem os atalhos

  @auto
  Cenario: CP-13 Troca bloqueada no navegador
    Dado um arquivo pendente
    Quando escolho outro projeto
    Entao o dialogo lista o pendente, cancelar mantem e descartar troca

  @auto
  Cenario: CP-14 Falha da API no navegador
    Dado a API responde erro
    Quando abro o seletor e depois tento de novo
    Entao a lista simples funciona e as categorias voltam

  @auto
  Cenario: CP-15 Larguras sem rolagem horizontal
    Dado as larguras 1440, 768, 390 e 320
    Quando abro o painel
    Entao nao ha rolagem horizontal, o botao mostra o nome e no celular o painel e tela cheia com alvos de 44 px

  @auto
  Cenario: CP-16 Escritorio
    Dado o Escritorio
    Quando abro, digito e escolho um projeto
    Entao nenhuma tecla chega aos atalhos da cena e o projeto troca

  @auto
  Cenario: CP-17 Desempenho
    Dado 100 projetos
    Quando filtro e desenho o painel
    Entao leva menos de 100 ms

  @auto
  Cenario: CP-19 Editor do Studio e canvas ficam com o atalho
    Dado o editor de codigo do Studio aberto ou o ultimo clique no canvas
    Quando aperto Ctrl+K
    Entao o seletor nao abre, e um clique fora devolve o atalho

  @manual
  Cenario: CP-18 Leitor de tela e telas reais
    Dado um leitor de tela e um canvas com a ilha carregada
    Quando uso o seletor
    Entao a quantidade de resultados e anunciada e os atalhos nao interferem na edicao
