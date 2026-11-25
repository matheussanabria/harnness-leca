# language: pt
# Historia: EP-26.08 (Resultado por carrossel)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Resultado por carrossel

  @auto
  Cenario: CP-01 Publicacoes salvas tem data valida e numeros nao negativos
    Dadas publicacoes com data invalida, numero negativo, angulo inventado e mais de vinte itens
    Quando o carrossel e normalizado e recarregado
    Entao ficam vinte, da mais nova para a mais antiga, com os numeros corrigidos e o angulo desconhecido descartado

  @auto
  Cenario: CP-02 O rascunho vem da capa e do briefing
    Dado um carrossel com briefing de angulo "risco" e estrutura "mito e verdade"
    Entao o rascunho traz a data de hoje, o texto da capa, o angulo e a estrutura
    E registrar e remover nao alteram o documento original

  @auto
  Cenario: CP-03 As taxas sao ponderadas pelo alcance
    Dadas duas publicacoes com alcances diferentes
    Entao salvamento e conversa sao a soma dividida pela soma do alcance
    E menos de tres publicacoes aparecem como amostra pequena

  @auto
  Cenario: CP-04 A comparacao junta os carrosseis por angulo e por estrutura
    Dados dois carrosseis com publicacoes de angulos diferentes
    Entao cada angulo vira uma linha, a melhor taxa de conversa vem primeiro e o que nao tem angulo aparece como "Sem registro"

  @auto
  Cenario: CP-05 A carga do projeto ignora quadros com erro
    Dados quatro quadros, um com erro, um vazio e um de outro tipo
    Entao so o carrossel valido entra na comparacao

  @auto
  Cenario: CP-06 No navegador, registrar, recarregar e comparar
    Dado um carrossel novo
    Quando registro uma publicacao e recarrego
    Entao ela continua la, com a taxa calculada e a marca de amostra pequena, e aparece na comparacao por angulo

  @manual
  Cenario: CP-07 Uso real
    Dadas publicacoes reais da Codificadores de Negocios
    Quando registro os numeros dos insights
    Entao a pessoa confere a comparacao e da o aceite
