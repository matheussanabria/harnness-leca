# language: pt
# Historia: EP-35.05 (O ajuste da pessoa como sinal)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Ajuste da pessoa nos cortes sugeridos

  @auto
  Cenario: CP-01 Inicio e fim propostos ficam guardados
    Dado um candidato sugerido
    Quando o clip e criado e a pessoa edita inicio e fim e salva
    Entao o inicio e o fim propostos continuam guardados, mesmo que a lista salva venha sem eles

  @auto
  Cenario: CP-02 Ajuste calculado
    Dado um corte em que a pessoa estendeu o fim em 20 s e aprovou
    Quando o ajuste e calculado
    Entao o registro mostra fim +20 s e inicio 0

  @auto
  Cenario: CP-03 Relatorio por modelo
    Dado cortes aprovados de modelos diferentes
    Quando o relatorio roda
    Entao mostra a mediana do ajuste por modelo e a parcela sem ajuste

  @auto
  Cenario: CP-04 Clip salvo antes da historia
    Dado clips sem inicio e fim propostos
    Quando o ajuste e o relatorio sao pedidos
    Entao nada quebra e o ajuste aparece como desconhecido

  @auto
  Cenario: CP-05 Exemplos so com consentimento
    Dado a pessoa sem consentimento para exemplos
    Quando o sugeridor monta o pedido
    Entao nenhum par proposto-aprovado e incluido
