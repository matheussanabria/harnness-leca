# language: pt
# Historia: EP-28.05 (Recortes em lote a partir de uma fonte)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Recortes em lote

  @auto
  Cenario: CP-01 Recorte vira edicao valida
    Dado um recorte aceito de 40 s para Reels
    Quando o lote prepara o render
    Entao a edicao video-edit@1 tem o trecho em cuts.keep e o destino escolhido

  @auto
  Cenario: CP-02 Legenda vem das palavras ja transcritas
    Dado uma fonte transcrita
    Quando um recorte e renderizado
    Entao a legenda usa as palavras do trecho, remapeadas, sem nova transcricao

  @auto
  Cenario: CP-03 Saida por recorte
    Dado tres recortes aceitos
    Quando o lote termina
    Entao cada um tem seu MP4 e sua conferencia em saida/recortes/<pasta>/

  @auto
  Cenario: CP-04 Falha isolada
    Dado tres recortes e o segundo falha
    Quando o lote roda
    Entao o primeiro e o terceiro terminam e o segundo fica com erro e o motivo

  @auto
  Cenario: CP-05 Cancelar o lote
    Dado um lote no segundo recorte
    Quando a pessoa cancela
    Entao o recorte atual para, os seguintes ficam cancelados e nenhum arquivo parcial fica em saida/

  @auto
  Cenario: CP-06 Nada roda sem aprovar a lista
    Dado uma lista com rev antigo, vazia ou um video ocupado
    Quando o lote e pedido
    Entao e recusado com stale_clips, no_clips ou video_busy e nada e renderizado

  @auto
  Cenario: CP-07 Sugeridos pendentes ficam de fora
    Dado uma lista com um sugerido ainda pendente
    Quando o lote roda
    Entao so os recortes aceitos sao renderizados

  @auto
  Cenario: CP-08 Aprovacao por recorte
    Dado dois recortes prontos
    Quando a pessoa aprova o primeiro
    Entao o segundo continua sem aprovacao e a aprovacao fica presa ao hash do arquivo

  @auto
  Cenario: CP-09 Tipo de job livre
    Dado um banco migrado ate a 028
    Quando a migracao 029 roda
    Entao os jobs continuam la e a tabela aceita o tipo clips

  @manual
  Cenario: CP-10 Lote na tela
    Dado a live com tres recortes aceitos
    Quando a pessoa aprova a lista, acompanha o progresso e aprova cada recorte
    Entao ve um MP4 conferido por recorte e a aprovacao de cada um em separado
