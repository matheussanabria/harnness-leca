# language: pt
# Historia: EP-26.06 (Variacoes de gancho da capa)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Variacoes de gancho da capa

  @auto
  Cenario: CP-01 As variacoes salvas sao saneadas, limitadas a cinco e voltam na recarga
    Dado sete variacoes com HTML perigoso
    Quando o carrossel e normalizado e recarregado
    Entao ficam cinco, sem script, com o angulo preservado

  @auto
  Cenario: CP-02 Variacao nova entra no topo e a mais antiga sai
    Dado cinco variacoes
    Quando chega mais uma
    Entao ela fica primeiro e a mais antiga sai

  @auto
  Cenario: CP-03 Usar uma variacao troca a capa e guarda a anterior
    Dada uma variacao na lista
    Quando eu uso essa variacao
    Entao ela vira a capa, os outros slides nao mudam e a capa antiga volta a lista como "capa anterior" com a data de uso

  @auto
  Cenario: CP-04 Os moldes geram uma variacao por angulo e o pedido ao chat cita so os angulos marcados
    Dados os angulos "tempo" e "risco"
    Entao surgem duas variacoes com colchetes para preencher
    E o pedido ao chat cita so os angulos marcados e o bloco capas

  @auto
  Cenario: CP-05 O bloco capas acrescenta variacoes sem mexer nos slides
    Dada uma resposta com bloco capas, ou com slides e capas
    Entao as capas entram, os slides so mudam quando ha bloco de slides, e um bloco sem capas da erro

  @auto
  Cenario: CP-06 No navegador, moldes, usar, chat e pedido
    Dado um carrossel novo
    Quando gero pelos moldes, uso uma variacao, recebo uma do chat e peco ao chat
    Entao a capa muda, a anterior fica na lista, a do chat aparece e o pedido vai para o campo do chat

  @manual
  Cenario: CP-07 Uso real
    Dado um carrossel real
    Quando gero e escolho ganchos
    Entao a pessoa confere e da o aceite
