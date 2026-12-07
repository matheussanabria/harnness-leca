# language: pt
Funcionalidade: Motor de localizacao (EP-38)

  @auto
  Cenario: CP-01 busca por area e segmento mostra origem e data
    Dado um scan concluido com lugares
    Quando a pessoa abre um lugar
    Entao ve a fonte, a data da coleta e a licenca de cada dado

  @auto
  Cenario: CP-02 falha no meio da busca preserva o que ja veio
    Dado um provedor que falha na terceira pagina
    Quando o scan termina
    Entao o estado e partially_completed e as paginas anteriores ficam salvas

  @auto
  Cenario: CP-03 reexecutar a mesma busca nao duplica lugares
    Dado um scan ja concluido
    Quando o mesmo scan roda de novo
    Entao nenhum lugar novo e criado

  @auto
  Cenario: CP-04 duplicidade vira sugestao e nunca uniao silenciosa
    Dado dois lugares com o mesmo telefone e nome parecido
    Quando a busca termina
    Entao aparece uma sugestao com a evidencia e nada e unido sem decisao

  @auto
  Cenario: CP-05 busca paga exige confirmacao do custo
    Dado um provedor com custo estimado
    Quando a pessoa inicia sem confirmar o valor
    Entao o servidor recusa com cost_confirmation_required e nenhum scan e criado

  @auto
  Cenario: CP-06 dado ausente e desconhecido e nao falso
    Dado um lugar sem telefone
    Quando o lugar e exibido
    Entao o telefone aparece como desconhecido

  @manual
  Cenario: CP-07 tela navegavel por teclado
    Dado a tela do motor aberta
    Quando a pessoa navega so por teclado
    Entao alcanca formulario, pinos, lista, detalhe e decisoes de duplicidade
