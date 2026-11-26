---
id: EP-29
titulo: "Atas de reuniao: transcricao de audio e video e geracao de ata"
prioridade: P2
status: backlog
depende: [EP-27]
tags: [harness-evolution, epico, ata, reuniao, transcricao, backlog]
---

# EP-29: Atas de reuniao

[Voltar ao indice](../../00-index.md)

Status: **backlog**. Ainda sem historias detalhadas: o epico existe para registrar o pedido e as decisoes ja tomadas. Detalhar so depois da 27.04 (transcricao) e da 27.03 (sonda).

## Objetivo
Enviar o audio ou o video de uma reuniao (por exemplo, 48 min corrigindo valores numa interface), obter a transcricao e uma ata, tudo pelo Harness. Hoje o usuario faz isso com um agente numa VPS que recebe audios.

## Reaproveita do EP-27
- Sonda de midia (27.03) e extracao de audio com ffmpeg.
- Transcricao com tempo por palavra (27.04), com a exigencia de audio longo, progresso e saida por trechos.
- Pastas por item (`projects/<slug>/...`), doctor e limites do ADR-021.

## Medido nos spikes (EP-27.00, material sintetico)
- Extrair o audio de 10 min: 1,7 s com ffmpeg (48 min: cerca de 8 s, extrapolado).
- Transcricao de 10 min: 73 s com o modelo `base` (48 min: cerca de 6 min, extrapolado e nao medido).
- Qualidade com fala real de reuniao nao foi medida.

## O que ainda nao existe
| Necessidade | Situacao |
|---|---|
| Quem falou o que (separacao de vozes) | O `faster-whisper` nao separa vozes. Exige componente extra, ainda sem estudo, possivelmente com chave e termos de uso de terceiros |
| Valores e textos que aparecem na tela | O audio nao traz isso. Caminho provavel: quadros capturados nos momentos de mudanca, anexados a ata. Ler o texto da imagem e outra etapa, sem desenho |
| Gerar a ata a partir da transcricao | Feito por um modelo de linguagem, com revisao do usuario antes de qualquer envio |
| Substituir o agente da VPS | Decisao pendente: migrar, conviver ou integrar |

## Regras
- O audio e o video ficam locais. Enviar a servico de terceiros so com consentimento explicito do usuario e segredo no cofre existente (ADR-021).
- Nada e enviado, compartilhado ou publicado sem aprovacao humana.

## Historias candidatas (nao detalhadas)
| Candidata | Descricao |
|---|---|
| Importar reuniao | Aceitar audio ou video, sondar e extrair o audio |
| Transcricao longa | Job com progresso e saida por trechos para mais de 1 h |
| Ata | Gerar a ata em formato definido pelo usuario, com revisao |
| Capturas de tela | Quadros nos momentos de mudanca anexados a ata |
| Falantes | Separacao de vozes, se for aprovada |
