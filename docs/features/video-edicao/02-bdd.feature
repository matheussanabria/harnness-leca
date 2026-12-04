# language: pt
Funcionalidade: Editar a cena sem o chat (EP-30.22)

  @auto
  Cenario: CP-01 texto editado pela pessoa aprova o roteiro novo
    Dado um video de 10 cenas
    Quando a pessoa muda o texto da cena 2
    Entao a previa mostra o novo texto e o roteiro fica aprovado com o hash novo

  @auto
  Cenario: CP-02 duracao invalida nao grava
    Dado uma duracao de 12 s
    Quando a pessoa salva
    Entao o erro aponta o campo e nada e gravado

  @auto
  Cenario: CP-03 reordenar cenas
    Dado a cena 4 movida para a posicao 2
    Quando salva
    Entao a ordem muda no roteiro, nas cenas e na previa

  @auto
  Cenario: CP-04 narrar so a cena editada
    Dado um texto novo
    Quando a pessoa pede narrar so esta cena
    Entao so essa cena ganha audio novo

  @auto
  Cenario: CP-05 conflito de versao
    Dado o video alterado em outra aba
    Quando a pessoa salva com rev antigo
    Entao recebe o conflito e nada e perdido

  @auto
  Cenario: CP-06 regerar uma cena preserva as edicoes das outras
    Dado o agente que regera a cena 5
    Quando termina
    Entao as edicoes das outras cenas continuam

  @manual
  Cenario: CP-07 uso so com teclado
    Dado o editor aberto
    Quando a pessoa seleciona, edita, salva e desfaz so com o teclado
    Entao consegue sem mouse

  @manual
  Cenario: CP-08 a pessoa corrige e exporta sem o agente
    Dado um video narrado
    Quando a pessoa corrige uma palavra, narra a cena e exporta
    Entao o MP4 sai com a correcao
