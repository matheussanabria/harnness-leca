# language: pt
# Historia: US-1795804513705-75714 (Conversa movida continua recebendo turnos no projeto de destino)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Sincronizacao de conversa movida

  @auto
  Cenario: CP-01 O turno novo chega no destino
    Dado uma conversa movida do projeto alfa para o beta
    Quando a sincronizacao grava a conversa com um turno novo pela origem
    Entao o arquivo no beta tem o turno novo
    E o alfa nao recria o arquivo

  @auto
  Cenario: CP-02 Nome com sufixo e movimentos encadeados
    Dado uma conversa movida para um destino que ja tinha um arquivo com o mesmo nome
    Quando ela e movida de novo para um terceiro projeto e a sincronizacao grava um turno novo
    Entao existe um unico arquivo dessa sessao no ultimo destino, com o turno novo
    E o arquivo de outra sessao nao muda

  @auto
  Cenario: CP-03 Destino inexistente nao grava nada
    Dado uma marca de movido que aponta para um projeto que nao existe
    Quando a sincronizacao grava a conversa
    Entao nenhum arquivo e criado
