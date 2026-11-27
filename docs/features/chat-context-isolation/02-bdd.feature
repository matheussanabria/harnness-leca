# language: pt
# Historia: us-1795791267151-16072 (Chat isola o contexto enquanto uma resposta chega)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Cenarios @manual dependem do navegador e ficam registrados ate existir teste de interface.
Funcionalidade: Isolar o contexto do chat durante uma resposta em andamento

  @auto
  Cenario: CP-01 Trocar de conversa e bloqueado enquanto a resposta chega
    Dado que a conversa na tela esta recebendo uma resposta
    Quando tento retomar outra conversa, iniciar um novo chat ou abrir uma conversa relacionada
    Entao a troca nao acontece
    E aparece o aviso para aguardar ou parar a resposta

  @auto
  Cenario: CP-02 Sem resposta em andamento a troca acontece normalmente
    Dado que a conversa na tela nao esta recebendo resposta
    Quando troco de conversa
    Entao a troca acontece e nenhum aviso aparece

  @auto
  Cenario: CP-03 A resposta so e finalizada na tela da conversa que a pediu
    Dado que uma resposta foi pedida na conversa A do projeto P
    Quando a resposta termina e a tela mostra outro projeto ou outra conversa
    Entao a conversa na tela nao e salva nem tem o estado de envio alterado

  @auto
  Cenario: CP-04 A conversa nova, ainda sem arquivo, continua sendo a origem
    Dado que a resposta foi pedida em uma conversa nova, sem arquivo
    Quando a resposta termina e a tela ainda mostra essa conversa
    Entao a conversa e salva normalmente

  @manual
  Cenario: CP-05 Trocar o motor durante a resposta nao move a sessao para outro motor
    Dado que uma resposta do motor X esta chegando
    Quando troco o motor selecionado para Y
    Entao a sessao da resposta continua gravada no motor X
