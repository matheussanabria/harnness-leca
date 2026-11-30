---
id: EP-27
titulo: "Edicao de video gravado: transcricao, cortes, legendas e composicao"
prioridade: P1
status: em-andamento
depende: [EP-24]
tags: [harness-evolution, epico, video, transcricao, legenda, ffmpeg]
---

# EP-27: Edicao de video gravado

[Voltar ao indice](../../00-index.md)

## Objetivo
Transformar um video bruto (por exemplo, um reel de 60 s) em MP4 9:16 com cortes de silencio, legenda palavra por palavra e musica, pedindo pelo chat e aprovando antes de qualquer saida.

## Problema em uma frase
O Harness so renderiza animacoes de tela (EP-24); nada decodifica, corta, transcreve ou compoe video gravado.

## Plano e decisoes
- Plano: `projects/harness-leca/context/plano-video-harness-v3.md` (substitui o v2). Estudo dos 6 reels no mesmo diretorio de uploads.
- ADR-021 (a escrever na 27.01): engine de edicao de video gravado e contratos `video-edit@1` e `captions@1`. Estende a decisao 5 do [ADR-018](../../03-decisions/ADR-018-motion-timeline-format.md).
- Decisoes fechadas: ffmpeg opcional (`HARNESS_FFMPEG_PATH`), transcricao local com `faster-whisper` (Python 3.12 isolado), CLI e chat antes do painel, maquina de conteudo semanal em epico proprio.

## Duracao dos videos
Alvo de 15 a 90 s, com 60 s como caso de aceite. O limite configuravel e fixado na 27.01 com os numeros da 27.00. Videos longos e cortes de lives ficam para o EP-28 (a criar depois da 27.07), que reaproveita o pipeline. O EP-27 nao poe teto rigido: a saida vai direto para disco, o limite e configuravel e a 27.00 mede uma gravacao longa para orientar o EP-28.

## Fora do epico
Videos longos e cortes de lives (EP-28), publicar sozinho, clonar voz, video por IA generativa, embutir o Clips Kitty (AGPL-3.0), `raea`, HyperFrames e a maquina de conteudo semanal.

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [27.00](27.00-spikes-descoberta.md) | Spikes A e B e relatorio de descoberta | P0 | nenhuma |
| [27.01](27.01-adr-contrato-video-edit.md) | ADR de edicao de video gravado e contratos video-edit@1 e captions@1 | P0 | 27.00 |
| [27.02](27.02-doctor-pastas.md) | video-doctor e convencao de pastas do video | P0 | 27.01 |
| [27.03](27.03-sonda-midia.md) | Sonda de midia | P1 | 27.02 |
| [27.04](27.04-transcricao.md) | Transcricao com tempo por palavra | P0 | 27.03 |
| [27.05](27.05-cortes-por-pausa.md) | Cortes automaticos por pausa | P1 | 27.04 |
| [27.06](27.06-camada-legenda.md) | Camada de legenda captions@1 com PNG e alfa | P0 | 27.01, 27.05 |
| [27.07](27.07-composicao-render-job.md) | Composicao e render como job | P0 | 27.06 |
| [27.08](27.08-conferencia-automatica.md) | Conferencia automatica do video | P1 | 27.07 |
| [27.09](27.09-ferramentas-agente-skill.md) | Ferramentas de agente, skill e ponto de aprovacao | P1 | 27.08 |
| [27.10](27.10-perfil-estilo-referencias.md) | Perfil de estilo por referencias | P2 | 27.09 |
| [27.11](27.11-painel-react.md) | Painel de video em ilha React | P2 | 27.09 |

Caminho critico: 27.00, 27.01, 27.03, 27.04, 27.05, 27.06, 27.07, 27.08, 27.09.

## Criterio de pronto do epico
Bruto de ~60 s com silencios vira MP4 9:16 com cortes e legenda sincronizada sem edicao manual, com o tempo de cada etapa medido na maquina do usuario.
