# language: pt
# Historia: melhoria do Harness "botao de gravar audio para digitar texto" (ditado no campo de mensagem)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
Funcionalidade: Ditado por voz no campo de mensagem

  @auto
  Cenario: CP-01 O texto falado entra no ponto do cursor
    Dado um campo com texto antes e depois do cursor
    Quando a pessoa dita uma frase
    Entao a frase fica entre os dois trechos, separada por um espaco de cada lado

  @auto
  Cenario: CP-02 Sem fala o campo nao muda
    Dado um campo com texto
    Quando o reconhecimento ainda nao entregou nada
    Entao o texto do campo permanece igual

  @auto
  Cenario: CP-03 Campo vazio recebe a frase sem espacos sobrando
    Dado um campo vazio
    Quando a pessoa dita uma frase
    Entao o campo contem so a frase

  @manual
  Cenario: CP-04 O botao liga e desliga o ditado nos tres campos
    Dado o chat principal, o Studio e o chat mini
    Quando a pessoa clica no microfone ao lado de Enviar
    Entao o botao fica vermelho e o texto aparece enquanto ela fala
    E ao clicar de novo o ditado para e o texto fica no campo

  @manual
  Cenario: CP-05 Microfone negado ou navegador sem suporte avisa
    Dado a permissao de microfone negada, ou um navegador sem reconhecimento de voz
    Quando a pessoa clica no microfone
    Entao aparece um aviso claro e o campo nao e alterado

  @manual
  Cenario: CP-06 Enviar a mensagem durante o ditado nao reaproveita o texto enviado
    Dado o ditado ligado
    Quando a pessoa envia a mensagem
    Entao o campo limpo recebe so a fala seguinte
