# Primeiro video do zero (EP-30.06, marco 1)

Tema proprio do projeto: "Como o harness cria videos". 8 cenas, 35 s, sem som, preset `editorial`, so os 5 blocos do lote 1, corte seco com troca de fundo.

## Roteiro aprovado (uma linha por cena)
1. abertura: um video do zero, sem editor
2. pedido: em uma frase (chip "Voce pede")
3. roteiro: o agente propoe o roteiro
4. aprovacao: voce aprova antes
5. cenas: vira cena por cena (com a caixa de prompt animada)
6. player: o player toca na hora
7. exporta: exporta em mp4 vertical
8. chamada: quer ver por dentro? Comenta HARNESS

Documento de cenas: `tests/helpers/first-video.js`. Teste: `tests/video-scenes-first-video.test.js`.

## Resultado medido
- Arquivo: `primeiro-video.mp4`, 1080 por 1920, 30 fps, 1050 quadros, 35 s, cerca de 520 KB.
- Tempo de exportacao: cerca de 141 s (1050 quadros, Chrome sem janela, sem ffmpeg).
- Amostras: `01-abertura.png` a `08-chamada.png`, um quadro no fim de cada cena. Detalhes em `resultado.json`.

## Defeito achado pela conferencia
A primeira exportacao saiu com uma faixa clara de 8 px no topo e na esquerda (margem padrao do body). Corrigido no compilador (`html,body{margin:0}`) e travado pelo teste (o quadro comeca em 0,0).

## Aceite (manual, CP-29)
Aceito em 2026-12-03 (ver `docs/features/video-do-zero/_status.md`): o MP4 foi assistido pela pessoa. Ajustes futuros viram historias novas.
Pontos que foram conferidos: texto pequeno para 1080 por 1920 (textScale), cenas com muito espaco vazio, sem som.
