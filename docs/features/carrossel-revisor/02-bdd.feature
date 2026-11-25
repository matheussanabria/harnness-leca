# language: pt
# Historia: EP-26.05 (Revisor automatico do carrossel)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Revisor automatico do carrossel

  @auto
  Cenario: CP-01 Um carrossel limpo nao tem avisos
    Dado um carrossel com capa, um slide de conteudo e um CTA dentro dos limites
    Entao o revisor nao aponta nada

  @auto
  Cenario: CP-02 Problemas de texto aparecem no slide certo
    Dado um gancho com 80 caracteres, um titulo com duas frases, texto longo, emoji, urgencia, colchetes e fonte reduzida
    Entao cada aviso aparece no slide em que esta, e emoji e erro

  @auto
  Cenario: CP-03 CTA, capa e briefing sao conferidos
    Dado um carrossel sem CTA, outro com dois CTAs e outro que pede compra no topo do funil
    Entao o revisor aponta CTA ausente, CTA duplo, compra no topo e numero de slides fora da estrutura

  @auto
  Cenario: CP-04 Numeros precisam estar no perfil
    Dado slides com 30%, R$ 49 e 3x mais
    Quando o perfil traz so 30% e R$ 49
    Entao so o 3x continua apontado, e o pedido de revisao para o chat leva os avisos

  @auto
  Cenario: CP-05 O contraste e medido nas cores pintadas
    Dado um destaque amarelo num slide claro e um texto apagado num slide escuro
    Entao os dois aparecem como erro de contraste, e o slide com imagem de fundo fica de fora

  @auto
  Cenario: CP-06 O pedido de revisao vai para o campo do chat sem enviar
    Quando o painel pede a revisao
    Entao o campo do chat recebe o texto e o foco, e nada e enviado

  @auto
  Cenario: CP-07 No navegador, contagem, selo, contraste e chat
    Dado um roteiro com gancho longo, urgencia e um numero sem fonte
    Quando troco o destaque para amarelo e abro a revisao
    Entao vejo a contagem na barra, o selo no card, o aviso de contraste e o pedido no chat

  @manual
  Cenario: CP-08 Uso real
    Dado um carrossel real da Codificadores de Negocios
    Quando abro a revisao e corrijo os avisos
    Entao a pessoa confere o resultado e da o aceite
