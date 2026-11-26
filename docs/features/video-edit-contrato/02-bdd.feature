# language: pt
# Historia: EP-27.01 (ADR de edicao de video gravado e contratos video-edit@1 e captions@1)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Contratos video-edit@1 e captions@1

  @auto
  Cenario: CP-01 Aceitar uma edicao valida
    Dado um documento video-edit@1 com fonte, cortes manuais, legenda, overlay e musica
    Quando valido o documento
    Entao ele e aceito sem erros e informa a duracao de saida

  @auto
  Cenario: CP-02 Recusar chave fora da lista permitida
    Quando o documento traz a chave "script"
    Entao o erro unknown_key aponta o caminho da chave

  @auto
  Cenario: CP-03 Recusar caminho que sai da pasta do video
    Quando a fonte, a legenda, a musica ou o estilo usam "..", caminho absoluto, letra de unidade ou barra invertida
    Entao cada um recebe o erro invalid_path com o seu caminho

  @auto
  Cenario: CP-04 Limite de duracao configuravel
    Dado cortes manuais que somam 200 s
    Quando valido com o limite padrao
    Entao o erro duration_too_long e devolvido
    E com o limite de 600 s o documento e aceito
    E nenhum limite configurado passa de 6 horas

  @auto
  Cenario: CP-05 Recusar trechos sobrepostos ou alem da fonte
    Quando os trechos de cuts.keep se sobrepoem ou terminam depois do video de origem
    Entao os erros segments_overlap e segment_beyond_source apontam o trecho

  @auto
  Cenario: CP-06 Overlay alem do fim do video
    Dado cortes que resultam em 30 s
    Quando um overlay termina em 31 s
    Entao o erro time_out_of_range aponta o overlay

  @auto
  Cenario: CP-07 Aceitar legendas captions@1 validas
    Dado palavras com inicio e fim em ms, ordenadas
    Quando valido o documento captions@1
    Entao ele e aceito e uma sobreposicao pequena vira so aviso

  @auto
  Cenario: CP-08 Recusar legenda com marcacao ou tempo invalido
    Quando uma palavra traz "<b>" ou fim menor que o inicio ou fora de ordem
    Entao os erros unsafe_text, invalid_range e time_not_increasing apontam a palavra

  @auto
  Cenario: CP-09 Todo erro traz caminho, codigo e mensagem
    Quando valido documentos invalidos de varios tipos
    Entao cada erro tem path, code e message em texto
