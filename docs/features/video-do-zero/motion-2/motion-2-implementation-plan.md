# Harness Motion 2.0: plano de implementação

Data: 2026-12-03. Nada aqui foi implementado. Todas as fases esperam a aprovação da pessoa. Base: [arquitetura](motion-2-architecture.md), [contratos](motion-2-contracts.md), [auditoria](motion-2-audit.md), [motion design](motion-2-motion-design.md), [voz e áudio](motion-2-voice-audio.md), [benchmark](motion-2-quality-benchmark.md).

Esforço em dias ideais de uma sessão de agente com revisão humana: P = até 1, M = 1 a 3, G = 3 a 6.

## 1. Revisão da priorização proposta

A ordem P0, P1 e P2 da missão foi mantida, com três mudanças justificadas:
1. **A correção da aprovação vem antes de tudo (F0).** É uma brecha real, e as fases seguintes estendem esse mecanismo ([arquitetura §6](motion-2-architecture.md)).
2. **"Narrativa e voz" foi dividida.** Corrigir o texto falado é P0, barato e sem dependência nova. Trocar o motor de voz depende de audição cega pela pessoa e fica em P1 (F5). Trocar o motor antes de corrigir o texto mediria a coisa errada.
3. **A mixagem com voz e efeitos sobe para P0 na forma mínima (F4a).** O vídeo mudo é a queixa mais fácil de perceber, a biblioteca já suporta áudio e os efeitos já existem. Música fica em P1.

## 2. Fases

### F0: Higiene e brecha de aprovação (P0)
| Tarefa | Esforço | Executor sugerido |
|---|---|---|
| Commit de 30.05 a 30.08: feito pela outra sessão em 2026-12-03 (commits 298de60 a 1a7ae09). Só conferir (D9 resolvida) | P | sessão principal |
| `approvalProblem` passa a comparar o texto de cada cena com o texto aprovado. `video_scenes_patch` que muda texto exige nova proposta | P | Sonnet (`software-developer`), com teste de regressão |
| Acentos no fixture do primeiro vídeo. README CP-29 coerente com `_status.md` | P | Haiku |

Aceite: um teste prova que gravar uma cena com texto diferente do aprovado é recusado. A suíte `tests/video-*` continua verde.

### F1: Ganhos visuais rápidos, sem contrato novo (P0)
| Tarefa | Esforço | Executor |
|---|---|---|
| Piso tipográfico e zonas seguras no perfil `editorial`. Blocos respeitam o piso. Legenda fora da faixa da interface do Reels | M | Sonnet |
| Permanência (`camera-drift`, respiração do foco) e saída curta em cada bloco do lote 1. Overshoot com `cubic-bezier` (já permitido: y livre) | M | Sonnet |
| Emenda ao ADR-018: `linear()`, `steps()` e novas propriedades. Bytes medidos sem indentação | M | sessão principal (decisão) e Sonnet (código) |
| Lint estrutural L1 a L7 (foco, piso, zona segura por caixa estimada, repetição de receita) | M | Sonnet |

Aceite: rodar o benchmark B0 (motor atual) e B1. O tempo parado cai de 91% para menos de 40%. A menor fonte fica em pelo menos 44 px. Nenhum texto fica na zona segura.

### F2: Narração separada da legenda (P0)
| Tarefa | Esforço | Executor |
|---|---|---|
| `video-script@2` (narração, tela com `span`, intenção) com validador, leitura de `@1` e hash novo | M | Sonnet, com o contrato fixado aqui |
| Voz lê `narration`. Normalização pt-BR (números, siglas, pontuação). Teste de `SpeakSsml` no SAPI | M | Sonnet |
| Legenda temporizada por `span` sobre as palavras da narração | M | Sonnet |
| Passe de revisão gramatical do roteiro com checklist pt-BR, antes de mostrar à pessoa | P | Sonnet (prompt) |
| `timing@1` persistido (duração do arquivo, pausas, fala e palavras com `src`) | P | Haiku |

Aceite: a narração do benchmark é lida inteira e gramatical. A legenda pode ser diferente do texto falado e continua sincronizada (medido contra marcação manual).

### F4a: Som no MP4, mínimo (P0, corresponde à 30.09 reescrita)
| Tarefa | Esforço | Executor |
|---|---|---|
| Efeitos do spike viram serviço. Mixagem offline (Web Audio) de voz e efeitos, com LUFS medido | M | Sonnet |
| Faixa de áudio no codificador, sonda de codec de áudio, opção `audio` no controller, fila e run. Sem `audio`, a saída é idêntica | G | sessão principal (caminho crítico da exportação) |
| Conferência: recusa arquivo mudo quando o áudio foi pedido. Duração do áudio igual à do vídeo | P | Sonnet |

Aceite: os CP-01 a CP-04 da 30.09, mais loudness integrado de -16 ±1 LUFS e true peak até -1 dB. O alvo é o mesmo do verificador já existente da EP-27 (`ui/server/services/video-check-rules.service.js`, `TARGET_LUFS = -16`), que aqui fica com tolerância ±1 em vez de ±2.

**Marco "melhora perceptível":** F0, F1, F2 e F4a, com o benchmark B0 contra B1 avaliado por pessoas ([benchmark §4](motion-2-quality-benchmark.md)). Soma estimada: 8 a 14 dias ideais.

### F3: Intenção, receitas e layout (P0 para P1, contrato `@2`)
| Tarefa | Esforço | Executor |
|---|---|---|
| `video-scenes@2` com validador e adaptador `@1`. Saída do primeiro vídeo byte a byte igual | M | sessão principal |
| Templates de layout com slots (6 iniciais) | G | Sonnet, com protótipo visual antes |
| Expansor de receitas (14) e gramática de movimento | G | Sonnet, uma receita por vez, com teste de determinismo |
| Ferramentas do agente e prompt passam a escrever intenção e receita | M | sessão principal |
| Lint no DOM headless (L8 a L13: contraste, sobreposição, cobertura, elementos em movimento) | M | Sonnet |

Aceite: o benchmark mostra movimento em 85% ou mais do tempo (parado no máximo 15%), pelo menos 6 receitas distintas por vídeo e nenhuma primária repetida em 3 cenas seguidas. Nota humana de Motion e Composição de pelo menos 4.

### F4b: Música (P1)
Música da pessoa ou CC0 (com licença registrada em `audio-mix@1`), ducking pelos tempos de fala, fades. Esforço M, executor Sonnet. Pede a decisão D4.

### F5: Motor de voz e alinhamento (P1, spike)
| Tarefa | Esforço | Executor |
|---|---|---|
| Adaptador `speak()` com motores plugáveis. Piper e Kokoro em venv isolada, opcionais, detectados pelo `doctor` | M | Sonnet |
| Spike cego: SAPI, Piper e Kokoro com o mesmo roteiro, a pessoa avalia | P (agente) e pessoa | Sonnet prepara, a pessoa ouve |
| Verdade de campo: 3 a 5 falas marcadas à mão. Comparação whisper com pareamento contra whisperX | M | Sonnet e pessoa |

Aceite: decisão registrada num ADR (emenda ao ADR-024) com notas da audição e erro p50/p95 por palavra.

### F6: Biblioteca de motion (P1)
Antigas 30.10 e 30.11, reescritas como **receitas e templates** sobre o `@2`. Blocos novos: counter, bars, week-strip, figure-scene, cross-out, laser-checklist. Transições: whip-pan, scroll, punch-zoom, flash-cut. Esforço G. Executor: combos OpenCode gratuitos ou Sonnet, um item por vez, porque são independentes e seguem um padrão.

### F7: Editor no Atelier (P2)
Painel de cenas (antiga 30.12) começando por protótipo (`ux-ui-designer`, Sonnet). Rotas HTTP de cenas, `motion-overrides@1`, regenerar uma cena, controles de áudio, portões A2 e A3 na interface. Esforço G.

### Bloqueado
30.13 (perfil por referências) depende da EP-27.10, que ainda não tem código.

## 3. Dependências

```mermaid
flowchart LR
  F0 --> F1 --> F3 --> F6
  F0 --> F2 --> F3
  F2 --> F4a --> F4b
  F2 --> F5
  F3 --> F7
  F4a --> F7
```

F1 e F2 podem andar em paralelo, em worktrees separados, porque mexem em arquivos diferentes (blocos e perfil numa, roteiro e voz na outra).

## 4. Impacto no backlog do EP-30

| História atual | Destino |
|---|---|
| 30.09 | Reescrita como F4a (lista de arquivos corrigida: codificador, run, encode, fila e controller) |
| 30.10, 30.11 | Absorvidas pela F6 sobre o `@2` |
| 30.12 | Vira F7 |
| 30.13 | Bloqueada pela EP-27.10 |
| Novas | F0 (aprovação), F1 (piso e permanência), F2 (narração), F3 (`@2`, layout, receitas), F4b (música), F5 (spike de voz) |

Reescrever as histórias é tarefa de documentação (subagente `business-analyst` em Sonnet, com revisão nesta sessão), depois que a pessoa aprovar este plano.

## 5. Testes e regressão

- **Em todas as fases:** a suíte `tests/video-*` continua verde (hoje 369 passam e 2 são pulados). O compilador continua determinístico.
- **A partir da F3:** o primeiro vídeo `@1` recompilado pelo caminho novo dá saída byte a byte igual.
- **Quadros de referência** em instantes fixos do benchmark, com tolerância ([benchmark §5](motion-2-quality-benchmark.md)).
- **Um MP4 exportado não é aprovação.** O fechamento de cada marco exige a régua humana.

## 6. Decisões que precisam da pessoa

| # | Decisão | Recomendação |
|---|---|---|
| D1 | Zonas seguras do Reels (os números divergem entre fontes) | Começar com topo de 220 px e base de 480 px. Ajustar depois de ver no celular |
| D2 | Criar `video-scenes@2` e `video-script@2` com adaptador, ou ampliar o `@1` | `@2` com adaptador: os campos novos mudam a semântica (texto vindo do roteiro) |
| D3 | Emenda ao ADR-018 (easings, propriedades, medida de bytes) | Aprovar |
| D4 | Fonte da música | Arquivo da pessoa ou CC0 com licença registrada. Nada no repositório |
| D5 | Aceitar motores de voz em Python numa venv isolada, opcionais | Sim, só depois do spike cego |
| D6 | O repositório é de uso comercial? | Define se XTTS-v2 e F5-TTS ficam fora de vez |
| D7 | Voz externa paga | Fora do MVP. Só por história própria, com consentimento e chave no cofre |
| D8 | Quem avalia no teste cego, e quantas pessoas | 3 a 5 pessoas, no celular |
| D9 | Coordenação com a sessão que trabalha no worktree `ep-30-01` | **Resolvida** (2026-12-03): a outra sessão fez commit de 30.05 a 30.08 (commits 298de60 a 1a7ae09) |
