# EP-31: plano do navegador hibrido (assistido e automatico)

Decisao do usuario em 2026-12-04: o navegador deve ser **visivel**, para acompanhar e intervir como no OpenBot, **e** manter o segundo plano. Um fluxo so passa a 100% automatico depois de validado por inteiro (login incluido). Ordem e historias abaixo sao **proposta**, ainda nao aprovada.

## Ciclo de um fluxo
1. **Assistido:** janela visivel. O agente navega; a pessoa pode pausar, agir (login, CAPTCHA) e devolver o controle.
2. **Validado:** a pessoa aprova a execucao completa; os passos viram um fluxo salvo e versionado.
3. **Automatico:** o fluxo roda sem janela, a pedido ou agendado.
4. **Volta ao assistido:** sessao expirada, CAPTCHA, pagina mudada ou passo com erro param a execucao e pedem a pessoa. Envio externo nunca e repetido sozinho.

## Ordem proposta
| Ordem | Historia | Entrega |
|---|---|---|
| 1 | 31.11 | Navegador no chat, como permissao por agente e por projeto (primeiro Claude) |
| 2 | 31.12 (nova) | Modo assistido: janela visivel, pausar, assumir e devolver |
| 3 | 31.03 | Cofre e sessoes por site: o login feito na janela e reaproveitado, cifrado e com validade |
| 4 | 31.13 (nova) | Validar e salvar o fluxo; reexecutar sem janela |
| 5 | 31.07 e 31.09 | Aprovacao de acoes sensiveis e agendamento |
| 6 | 31.08 | Painel de fila, evidencias e fluxos |

## Pontos a decidir nas historias
- **Visivel:** primeiro uma janela real do Chrome na maquina do usuario (menor esforco, intervencao nativa). Ver a pagina dentro da interface do Harness fica para depois.
- A parada em login e CAPTCHA (31.06) no modo assistido vira "aguardando voce", nao fim da execucao.
- A senha e digitada pela pessoa na janela; o agente nao a recebe.
- A janela exige o engine host na sessao grafica do usuario; nao vale para VPS (31.10).
