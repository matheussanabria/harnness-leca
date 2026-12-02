---
feature: video-cortes-em-serie
story: EP-35.01
source: NotebookLM, run over the transcript of the live os-socios-genios (pasted by the person on 2026-12-02)
status: reference, not human-rated
---
# Series reference: NotebookLM suggestions for os-socios-genios

Another model's reading of the same transcript, not a rating by the person. Use it to calibrate the series of [EP-35.01](../../harness-evolution/02-epics/EP-35-qualidade-dos-recortes/35.01-cortes-em-serie.md): the shape is one horizontal block with several vertical parts, each with a hook title. Timestamps were not checked against `trabalho/transcricao.json` yet.

| Pack | Horizontal (length) | Vertical parts (length) | Part titles |
|---|---|---|---|
| 1 | 06:25-13:28 (423 s) | 06:25-07:28 (63 s); 09:30-11:42 (132 s); 12:00-13:28 (88 s) | Até Isaac Newton caiu em uma bolha financeira; O cálculo que Newton inventou e escondeu na gaveta; A ciência não evolui em linha reta |
| 2 | 18:38-27:11 (513 s) | 21:44-23:31 (107 s); 23:31-25:25 (114 s); 25:27-27:11 (104 s) | O que é Cálculo Integral explicado sem fórmulas; Arquimedes fez Cálculo 2.000 anos antes de Newton; A verdadeira história do Eureca! |
| 3 | 27:40-42:35 (895 s) | 27:40-29:15 (95 s); 29:15-33:17 (242 s); 34:34-36:12 (98 s); 41:46-42:35 (49 s) | As línguas morrem, a matemática fica; O teste das bananas amarelas e o Cisne Negro; 450 páginas para provar que 1 + 1 = 2; Como Bertrand Russell provou que ele é o Papa |
| 4 | 58:26-1:05:18 (412 s) | 58:26-59:11 (45 s); 59:11-1:01:00 (109 s); 1:01:11-1:03:55 (164 s) | Como os gregos faziam conta sem números; Ele mediu a Terra com um graveto e uma sombra; O livro que mudou Abraham Lincoln e Thomas Hobbes |
| 5 | 1:21:24-1:36:18 (894 s), or 1:38:44-1:44:52 | 1:21:24-1:26:35 (311 s); 1:26:36-1:36:18 (582 s, split into 1:32:18-1:32:55 and 1:33:43-1:36:09); bonus 1:44:15-1:44:52 (37 s) | Por que barraram o Nobel da Relatividade de Einstein; A ideia mais linda de Einstein; Por que usam Física Quântica para enganar as pessoas |

## What it says about the story contract
- **Horizontal reaches 15 min** (packs 3 and 5); the story caps a dense moment at 10 min.
- **Parts are ordered but not contiguous**: gaps of 18 s to 2 min between parts (packs 1, 3, 4) drop filler. The story says "consecutivas".
- **Parts may pass 3 min** (242 s, 311 s, and a 582 s block that the source splits again). Today's `MAX_MS` of 3 min would split or cut them.
- **Every part carries a hook title**, which ties the series to EP-35.04.
- **A bonus part can sit outside the horizontal** (pack 5), so a part is not always inside its block.
