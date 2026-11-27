# language: pt
# Historia: us-1795792814324-16060 (Chat leve em segundo plano e troca de projeto espera a resposta)
# Convencao: cada cenario @auto tem o identificador CP-nn no titulo de um teste em tests/*.test.js.
# Cenarios @manual dependem do navegador e ficam registrados ate existir teste de interface.
Funcionalidade: Chat leve durante a resposta, inclusive com a aba em segundo plano

  @auto
  Cenario: CP-01 Varias atualizacoes no mesmo quadro geram um unico redesenho
    Dado que a resposta chega em pedacos muito rapidos
    Quando varios pedacos chegam antes do proximo quadro de animacao
    Entao o historico e redesenhado uma unica vez, com o estado mais recente

  @auto
  Cenario: CP-02 Aba oculta nao redesenha e ao voltar redesenha uma vez
    Dado que a aba do chat esta oculta e a resposta continua chegando
    Quando chegam novos pedacos
    Entao nenhum redesenho acontece
    E ao voltar para a aba o historico e redesenhado uma vez com o estado mais recente

  @auto
  Cenario: CP-03 O fim da resposta cancela o redesenho pendente
    Dado que ha um redesenho agendado para o proximo quadro
    Quando a resposta termina e o redesenho pendente e cancelado
    Entao o redesenho agendado nao acontece
    E um novo pedaco depois disso volta a agendar normalmente

  @auto
  Cenario: CP-04 O markdown de turnos concluidos e reaproveitado
    Dado que o historico tem turnos concluidos e um turno em streaming
    Quando o historico e redesenhado varias vezes
    Entao o markdown de cada turno concluido e convertido uma unica vez
    E o texto parcial do turno em streaming nao entra no cache

  @auto
  Cenario: CP-05 Ao voltar para a aba, um stream saudavel nao e reconectado
    Dado que a aba voltou a ficar visivel e o stream recebeu dados ha poucos segundos
    Quando a volta e tratada
    Entao a conexao atual e mantida

  @auto
  Cenario: CP-06 Ao voltar para a aba, um stream parado reconecta sem espera
    Dado que a aba voltou a ficar visivel e o stream esta parado ha mais de 20 segundos
    Quando a volta e tratada
    Entao a conexao e refeita a partir do proximo evento
    E a reconexao nao espera o intervalo de recuo

  @auto
  Cenario: CP-07 Com a aba oculta a reconexao espera so a rede, sem gastar tentativas
    Dado que a conexao caiu com a aba oculta e a rede esta disponivel
    Quando a reconexao e tentada
    Entao ela acontece sem esperar a aba ficar visivel
    E a resposta chega ao fim

  @auto
  Cenario: CP-08 Trocar de projeto na mesma aba e bloqueado durante a resposta
    Dado que a conversa do projeto P esta recebendo uma resposta
    Quando tento trocar de projeto
    Entao a troca pede decisao do usuario
    E depois que a resposta termina a troca acontece sem pedir nada

  @manual
  Cenario: CP-09 Com a aba em segundo plano a resposta termina tao rapido quanto em primeiro plano
    Dado que envio uma pergunta longa e troco para outra aba
    Quando volto para a aba do chat
    Entao a resposta esta completa e a tela atualiza sem travar
