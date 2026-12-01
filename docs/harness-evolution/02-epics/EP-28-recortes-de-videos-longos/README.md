---
id: EP-28
titulo: "Recortes de videos longos e lives para Reels, TikTok, Shorts e YouTube"
prioridade: P1
status: em-andamento
depende: [EP-27]
tags: [harness-evolution, epico, video, recortes, lives]
---

# EP-28: Recortes de videos longos e lives

[Voltar ao indice](../../00-index.md)

## Objetivo
De uma gravacao longa (por exemplo, uma live de 1 hora), tirar varios videos curtos, cada um no formato do destino (Reels, TikTok, Shorts ou YouTube), com legenda, conferencia e aprovacao, escolhendo os trechos de dois jeitos: sugeridos pelo sistema a partir do texto e marcados pela pessoa na tela.

## Problema em uma frase
A EP-27 edita um video por vez e so no formato vertical; nada separa os melhores trechos de uma live em varios videos.

## Decisoes do usuario (2026-11-28)
- Escolha dos trechos: **os dois modos**, sugestao do sistema e marcacao manual, na mesma lista.
- A duracao e o formato dependem do **destino** (Reels, TikTok, Shorts, YouTube).
- Nada e renderizado nem aprovado sem a pessoa.

## Reaproveita da EP-27
Transcricao com tempo por palavra e em janelas, sonda, legenda por estado, composicao com ffmpeg, conferencia, aprovacao por hash e o painel `/video` ([ADR-021](../../03-decisions/ADR-021-recorded-video-editing.md)).

## Fora do epico
Publicar sozinho nas plataformas, clonar voz, video por IA generativa, deteccao de rosto ou de quem fala, e cortes baseados em audiencia ou metricas das plataformas.

## Historias
| ID | Historia | Prioridade | Depende de |
|---|---|---|---|
| [28.01](28.01-destinos-formatos.md) | Destinos e formatos de saida | P0 | EP-27.07 |
| [28.02](28.02-fonte-longa.md) | Fonte longa: sonda, transcricao e indice por tempo | P0 | EP-27.04 |
| [28.03](28.03-sugestao-de-trechos.md) | Sugestao de trechos pelo texto | P1 | EP-28.02, EP-28.01 |
| [28.04](28.04-marcacao-manual.md) | Marcacao manual de trechos na tela | P1 | EP-28.02 |
| [28.05](28.05-recortes-em-lote.md) | Recortes em lote a partir de uma fonte | P0 | EP-28.01, EP-28.02 |
| [28.06](28.06-painel-de-recortes.md) | Painel de recortes e legenda horizontal | P2 | EP-28.03, EP-28.04, EP-28.05 |
| [28.07](28.07-fonte-de-varias-horas.md) | Fonte de varias horas (lives de ate 8 h) | P0 | EP-28.02 |
| [28.08](28.08-importacao-por-caminho-local.md) | Importar gravacao do disco sem upload | P0 | EP-28.07 |
| [28.09](28.09-fila-de-video-persistente.md) | Fila de video persistente no SQLite | P0 | nenhuma |
| [28.10](28.10-spike-modo-de-sugestao.md) | Spike: regras locais, Ollama ou motor externo na sugestao de trechos | P0 | EP-28.07 |
| [28.11](28.11-transcricao-progressiva.md) | Transcricao progressiva: marcar trechos enquanto a transcricao roda | P1 | EP-28.04, EP-28.07 |
| [28.12](28.12-spike-outros-modelos.md) | Spike: outros modelos e quadros do video na sugestao de trechos | P1 | EP-28.03, EP-28.10 |

Caminho critico (revisto em 2026-11-30): 28.01, 28.02, 28.07, 28.08, 28.09, 28.10, depois 28.04, 28.05, 28.11, 28.06 e por ultimo 28.03.

## Decisao do usuario (2026-11-30, depois do spike 28.10)
Na primeira rodada do spike, nenhum modo de sugestao baseado no texto achou trechos virais numa live de gameplay real. A marcacao manual (28.04) e os recortes em lote (28.05) vem antes: a pessoa escolhe os trechos e o sistema produz os videos. A sugestao automatica (28.03) vira uma ajuda posterior, guiada pela segunda rodada do spike. Sinais de audiencia (trechos mais reproduzidos, chat) seguem fora deste epico e ficam no [EP-34](../EP-34-sinais-de-audiencia/README.md).

## Decisao do usuario (2026-12-01)
Os trechos sugeridos no painel ainda nao agradam: a qualidade da 28.03 fica pendente e a [28.12](28.12-spike-outros-modelos.md) testa outros modelos e quadros do video.

## Criterio de pronto do epico
Uma live de cerca de 1 hora vira de 5 a 10 videos curtos aprovados, cada um no formato do destino, com o tempo de cada etapa medido na maquina da pessoa.

## Riscos do epico
- **Qualidade da sugestao:** so a pessoa julga; exige sonda com fala real, como a licao do EP-21.
- **Tempo e memoria em fonte longa:** medir com 1 h real antes de prometer numeros.
- **Limites das plataformas mudam:** ficam em um arquivo de dados com data de conferencia.
- **Legenda horizontal nao existe:** protótipo aprovado antes do codigo.
