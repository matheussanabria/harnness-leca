Feature: Atelier previsivel com Design System global
  Projeto sem DS proprio usa o DS dos Codificadores e ajusta so a identidade visual.

  @auto
  Scenario: CP-01 Preview de projeto sem DS carrega o DS global
    Given um projeto sem design/ds e um prototipo com dsComponents
    When o preview e montado
    Then tokens e CSS dos componentes globais estao na pagina

  @auto
  Scenario: CP-02 Contexto do agente sempre traz o guia do DS
    Given um prototipo vazio com dsComponents
    When o contexto do agente e montado
    Then ele traz o guia do DS e a regra de identidade

  @auto
  Scenario: CP-03 Controle sem classe do DS e recusado
    Given uma tela com select ou input sem classe
    When o agente grava
    Then a gravacao e recusada com a correcao

  @auto
  Scenario: CP-04 Cor fixa inline e recusada
    Given uma tela com style color hex
    When o agente grava
    Then e recusada pedindo var token

  @auto
  Scenario: CP-05 Formulario dentro do padrao e aceito
    Given label field, btn e tokens
    When o agente grava
    Then a gravacao e aceita

  @auto
  Scenario: CP-06 Hex em patch de estilos so vale dentro de root
    Given atelier_patch_styles com hex fora e dentro de root
    Then fora e recusado e dentro e aceito

  @auto
  Scenario: CP-07 Prototipo existente ou opt-out nao muda
    Given um prototipo sem dsComponents ou com dsGuard false
    When o agente grava
    Then nada e recusado

  @manual
  Scenario: CP-08 Paridade entre motor gratuito e pago
    Given o mesmo briefing nos dois motores
    When o formulario de movimentacao e gerado
    Then os dois passam no sensor com o mesmo padrao visual

  @auto
  Scenario: CP-09 Layout fora da tela adia a conclusao uma vez
    Given um prototipo sob o DS com conteudo alem da borda
    When o agente chama atelier_complete
    Then a conclusao e recusada com a lista e a segunda chamada passa

  @auto
  Scenario: CP-10 Layout limpo, prototipo existente ou sem navegador nao bloqueiam
    Given layout limpo, prototipo sem dsComponents ou sem navegador
    When o agente chama atelier_complete
    Then a conclusao e aceita

  @auto
  Scenario: CP-11 Navegador real encontra conteudo alem da borda direita
    Given uma tela com elemento de 2400 px
    When o sensor de layout roda a 1280 px
    Then ele reporta a tela e a largura
