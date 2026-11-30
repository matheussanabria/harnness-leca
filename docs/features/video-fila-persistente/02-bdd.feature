# language: pt
# Historia: EP-28.09 (Fila de video persistente no SQLite)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Fila de video persistente

  @auto
  Cenario: CP-01 Jobs na fila sobrevivem ao reinicio
    Dado dois jobs "queued" do mesmo projeto gravados no banco
    Quando o servidor reinicia
    Entao os dois voltam a fila e rodam na ordem em que foram criados

  @auto
  Cenario: CP-02 Job que rodava vira interrompido
    Dado um job "running" no momento do reinicio
    Quando o servidor sobe
    Entao o job aparece como "interrupted" e nao roda sozinho

  @auto
  Cenario: CP-03 Nova tentativa
    Dado um job "interrupted"
    Quando a pessoa pede nova tentativa
    Entao ele volta a "queued" com o mesmo pedido e roda

  @auto
  Cenario: CP-04 Transcricao retoma das janelas prontas
    Dado uma transcricao interrompida com janelas ja concluidas
    Quando a nova tentativa roda
    Entao so as janelas que faltam sao processadas

  @auto
  Cenario: CP-05 Render recomeca do zero
    Dado um render interrompido
    Quando a nova tentativa roda
    Entao o render comeca do inicio e nenhuma saida parcial fica em saida/

  @auto
  Cenario: CP-06 Um job por projeto
    Dado dois jobs elegiveis do mesmo projeto, um deles recuperado do banco
    Quando a fila decide o proximo
    Entao apenas um roda por vez

  @auto
  Cenario: CP-07 Tempo limite
    Dado um job que passa do tempo limite
    Quando o tempo acaba
    Entao ele termina com o codigo "job_timeout", como hoje

  @auto
  Cenario: CP-08 Contrato das rotas
    Dado as rotas de jobs de video
    Quando um job e consultado
    Entao os campos JSON sao os de antes, com "interrupted" como unico valor novo de status

  @auto
  Cenario: CP-09 Falha na migracao
    Dado uma migracao que falha
    Quando o servidor sobe
    Entao o erro e claro e a fila de video recusa jobs novos com codigo proprio

  @auto
  Cenario: CP-10 Painel reencontra o job
    Dado um job do video que ainda existe no banco
    Quando a pessoa reabre a tela do video
    Entao o estado do video traz o ultimo job e o painel volta a acompanha-lo

  @manual
  Cenario: CP-11 Interrompido na tela
    Dado uma transcricao interrompida por reinicio
    Quando a pessoa abre o painel
    Entao ve o aviso de interrompido com quantas janelas foram mantidas e os botoes "Tentar de novo" e "Descartar"
