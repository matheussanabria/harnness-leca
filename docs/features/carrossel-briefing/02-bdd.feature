# language: pt
# Historia: EP-26.03 (Biblioteca de estruturas e briefing)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Briefing do carrossel

  @auto
  Cenario: CP-01 Toda estrutura tem gancho na capa, um CTA no fim e cabe em 10 slides
    Dada a biblioteca de estruturas
    Entao cada estrutura comeca com gancho em capa e termina com um CTA
    E mito e verdade, erro e correcao, objecao e resposta ficam no mesmo slide
    E nenhuma orientacao pede numero sem condicao

  @auto
  Cenario: CP-02 O briefing sobrevive a recarga e descarta ids desconhecidos
    Dado um briefing com etapa, nivel, angulo, estrutura, CTA e objetivo
    Quando o carrossel e salvo e recarregado
    Entao o briefing volta igual, e etapa ou estrutura inexistente e descartada

  @auto
  Cenario: CP-03 As estruturas que servem a etapa e ao nivel aparecem primeiro
    Dado etapa "fechar" e nivel 5
    Entao "caso real" e "objecoes respondidas" sao as recomendadas e vem antes das outras

  @auto
  Cenario: CP-04 O prompt leva so as pecas escolhidas
    Dado um briefing com nivel 1, angulo "risco", estrutura "mito e verdade" e CTA "comentar"
    Entao o prompt manda falar como nivel 2, traz a estrutura escolhida, o CTA e os limites eticos
    E nao traz outras estruturas, outros angulos nem outros CTAs

  @auto
  Cenario: CP-05 O esqueleto segue a estrutura e o chat recebe perfil, briefing e roteiro nessa ordem
    Dada a estrutura "mito e verdade"
    Quando monto o esqueleto
    Entao ele tem os slides minimos da estrutura com o layout riscados
    E o estado enviado ao chat traz o perfil, depois o briefing, depois o roteiro

  @auto
  Cenario: CP-06 No navegador, briefing, esqueleto e recarga
    Dado um carrossel novo
    Quando preencho o briefing, escolho a estrutura recomendada e monto o esqueleto
    Entao o carrossel tem os slides da estrutura, e depois de recarregar o chat recebe o briefing

  @manual
  Cenario: CP-07 Pedido real ao chat com briefing
    Dado o perfil da Codificadores de Negocios e um briefing
    Quando peco "escreva o carrossel" no chat
    Entao o carrossel segue a estrutura, um assunto por slide e o CTA escolhido, e a pessoa da o aceite
