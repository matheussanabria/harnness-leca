# language: pt
Funcionalidade: Cenas com elementos que ilustram a fala (EP-30.21)

  @auto
  Cenario: CP-01 grupos de itens destacam na palavra falada
    Dado uma lista com cinco itens na palavra "5W" e dois no meio dela
    Quando a narracao grava os tempos
    Entao os cinco primeiros aparecem juntos e depois os dois ultimos

  @auto
  Cenario: CP-02 a arvore de pastas entra em ordem
    Dado uma janela de editor com a arvore de uma skill
    Quando a cena e compilada
    Entao cada linha tem sua propria entrada, em ordem

  @auto
  Cenario: CP-03 o diagrama aparece por etapas
    Dado um fluxo de tres nos com setas
    Quando a cena e compilada
    Entao cada no tem sua propria entrada, em ordem

  @auto
  Cenario: CP-04 cena so com texto e recusada
    Dado um roteiro aprovado
    Quando o agente grava uma cena apenas com texto
    Entao a gravacao e recusada com o id da cena

  @auto
  Cenario: CP-05 texto que nao cabe e recusado ao salvar
    Dado uma frase longa em um bloco de uma linha
    Quando as cenas sao compiladas
    Entao o erro diz a cena e o bloco

  @auto
  Cenario: CP-06 icone fora da lista e recusado
    Dado um icone que nao esta na lista permitida
    Quando as cenas sao compiladas
    Entao o erro e icon_unknown

  @auto
  Cenario: CP-08 a pilha curta fica centralizada
    Dado uma cena com poucos elementos
    Quando e compilada
    Entao o conjunto fica no meio da area de texto

  @auto
  Cenario: CP-09 at errado e recusado
    Dado um at invalido ou antigo
    Quando compila ou narra de novo
    Entao o erro aponta o campo e os tempos antigos somem

  @manual
  Cenario: CP-07 a pessoa aprova o MP4
    Dado o video sobre skill gerado com som
    Quando a pessoa assiste
    Entao aprova o resultado
