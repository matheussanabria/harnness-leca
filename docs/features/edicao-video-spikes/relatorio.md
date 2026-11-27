# Relatorio dos spikes EP-27.00

Data: 2026-11-25. Maquina: Windows 11 Pro 26100, 14,8 GB de RAM, GPU AMD Radeon integrada (sem uso de GPU), Chrome e Node v26.13.1.
Ferramentas: ffmpeg 9.1 (Gyan), faster-whisper 1.2.1 em Python 3.12.10 (`av` 15.1.0), `mediabunny` 1.65.2.
Scripts: `tools/video-spike/` (`transcribe.py`, `alpha.js`, `mediabunny-cut.js`). Material de teste fora do repositorio, em `%LOCALAPPDATA%\harness-tools\spike\`.

## Limites desta medicao (ler antes dos numeros)
- **Material sintetico:** video `testsrc2` 1080x1920, 30 fps, 8 Mbps, com fala da voz `Microsoft Maria` (pt-BR) e pausas de 3,2 s. Nao e fala real: **a acuracia de transcricao em portugues real nao foi medida**.
- Uma execucao por medida, sem repeticao. O erro de palavras do mesmo modelo variou entre duas execucoes (modelo `small`: 0,132 e 0,0).
- Memoria do `mediabunny` e o heap de JS do Chrome, nao o processo inteiro. A do ffmpeg e o pico do processo.
- `whisper.cpp` nao foi medido: a release v1.9.6 nao publica binario de Windows e a maquina nao tem compilador.
- A gravacao longa (10 min) e o video de 61,5 s repetido 10 vezes e recodificado.

## Spike A: cortar, concatenar e extrair audio (61,5 s, 1080x1920)
Tarefa: manter 3 trechos de 10 s (30 s de saida, 900 quadros), reencodar em H.264 e AAC.

| Via | Corte e concatenacao | Audio WAV 16 kHz mono | Memoria |
|---|---|---|---|
| ffmpeg (libx264 veryfast) | 9,4 s | 0,3 s | pico 623 MB |
| `mediabunny` no Chrome | 24,0 s | 0,7 s | heap JS 101 MB; saida em memoria (41 MB) |
| ffmpeg `silencedetect` | 3,4 s (7 silencios) | | 136 MB |

- A saida do `mediabunny` esta correta: 900 quadros H.264, AAC, 30,04 s; WAV com 16 kHz mono e 61,5 s.
- O `mediabunny` decodifica, corta em varios trechos, junta e extrai audio sem ffmpeg. E cerca de 2,5x mais lento e guarda a saida inteira em memoria (`BufferTarget`).
- AAC mono em 22,05 kHz **nao e codificavel** no Chrome (`mp4a.40.5`). Com 48 kHz estereo (caso real de celular) funciona. O caminho por `mediabunny` precisa reamostrar antes.

## Spike B: legenda com fundo transparente (1080x1920)
- `page.screenshot({ omitBackground: true })` com a pagina transparente entrega **alfa real**: canto com alfa 0 e texto com alfa 255, verificado dentro do Chrome.
- PNG de 120 a 123 KB cada.
- Render por quadro (como o motion faz): **180 ms por quadro**. Para 60 s a 30 fps (1800 quadros) seriam ~324 s so de captura.
- Render por estado (so quando a palavra muda): 338 ms por estado, incluindo o carregamento da pagina. 13 estados levam ~4,4 s. **Cerca de 70x mais barato.**
- Composicao no ffmpeg com 13 PNG e `overlay` com `enable='between(t,a,b)'` sobre o video de 61,5 s: 23,5 s (0,38x o tempo real, dominado pela recodificacao). Quadro conferido a olho: legenda sobre o video, palavra atual em amarelo.
- O texto de teste quebrou em 4 linhas: o limite de 2 linhas e a zona segura precisam ser impostos pela 27.06.

## Transcricao (faster-whisper, CPU, int8, `language=pt`, tempo por palavra)
| Modelo | 61,5 s: tempo | Erro de palavras | Pico de memoria | 10 min: tempo | 10 min: pico |
|---|---|---|---|---|---|
| tiny | 4,0 s | 0,105 | 238 MB | 40 s | 674 MB |
| base | 7,4 a 11 s | 0,197 | nao medido | 73 s | 732 MB |
| small | 39 a 43 s | 0,132 e 0,0 | 954 MB | nao medido | |

- Tempo por palavra funciona nos tres modelos (inicio e fim em segundos por palavra).
- Sem filtro de voz o modelo pode alucinar nas pausas longas (contagens de palavras variaram entre execucoes). Usar `vad_filter` e medir com fala real.
- Escala quase linear: 10 min de audio levam 73 s com `base`.

## Spike C: gravacao de 10 min (615 s, 1080x1920, 622 MB)
| Etapa | Resultado |
|---|---|
| ffprobe | 0,1 s |
| Audio 16 kHz mono (ffmpeg) | 1,7 s |
| `silencedetect` (ffmpeg) | 1,4 s |
| 3 cortes com seek (ffmpeg) | 8,9 s |
| `mediabunny` com leitura por HTTP `Range`: 3 trechos de 10 s | 24,6 s, heap JS 193 MB |
| `mediabunny`: WAV de 10 min | 8,6 s |
| Transcricao `tiny` / `base` | 40 s / 73 s |

O que impede escalar para horas:
1. **`route.fulfill` do Playwright quebra acima de ~512 MB** (converte o corpo inteiro em texto: `Cannot create a string longer than 0x1fffffe8`). O caminho do encoder atual serve arquivos assim e nao serve para video longo. A saida foi servir por HTTP local com `Range`.
2. **A saida do `mediabunny` fica toda em memoria** (`BufferTarget` mais base64 para sair do navegador). Cresce com a duracao da saida.
3. **Um arquivo derrubou o `mediabunny`:** o gerado por `-stream_loop` com `-c copy` falhou com `Timestamps cannot be smaller than the largest timestamp of the previous GOP (largest 1844674407370 s)`. **Correcao de 2026-11-26 (27.03):** o `ffprobe` nao ve nada de errado nesse arquivo (varredura de todos os pacotes: dts sem regressao, pts sem duplicata, sem buracos, audio normal), entao uma sonda baseada no ffprobe nao detecta o problema. A falha e especifica da leitura do `mediabunny` nesse arquivo e so afeta o plano B.
4. A transcricao e a composicao crescem linearmente (~0,12x e ~0,4x do tempo real); 2 h de video levariam ~15 min de transcricao e ~50 min de composicao com os mesmos parametros.

## Complemento de 2026-11-26 (27.04): memoria em audio longo
O Spike C mediu so 10 min e nao mostrava o limite: o `faster-whisper` decodifica o arquivo inteiro para a memoria. Com o modelo `tiny`:

| Audio | Arquivo inteiro | Em janelas de 10 min |
|---|---|---|
| 10 min: pico | 545 MB | 568 MB (uma janela); 249 MB com janelas de 60 s |
| 51 min: pico | 2107 MB | 588 MB |
| 51 min: tempo | 241 s | 206 s |
| 51 min: erro de palavras | 0,0395 | 0,0408 |

Material sintetico e repetido, uma execucao por medida. Os modelos `base` e `small` em audio longo nao foram medidos em memoria depois das janelas.

## Complemento de 2026-11-27: fala real em portugues
Uma gravacao de reuniao do usuario (25,5 min, 1800x1080, fps variavel, mais de uma pessoa, termos tecnicos). O arquivo e o conteudo ficam fora do repositorio. Uma execucao por modelo, CPU, janelas de 10 min, com filtro de voz.

| Medida | base | small |
|---|---|---|
| Tempo (extracao e transcricao) | 398 s (0,26x o tempo real) | 708 s (0,46x) |
| Pico de memoria do motor | 683 MB | 854 MB |
| Palavras | 2699 | 2623 |
| Pausas de 0,4 s ou mais / 3 s ou mais | 238 / 38 | 248 / 43 |
| Maior trecho sem palavras | 52,6 s | 50,8 s |
| Repeticao de 6 palavras em sequencia (laco do motor) | 0 | 0 |

- Divergencia entre os modelos: 31,2% das palavras (distancia de edicao sobre o small). **Isso nao e acuracia:** falta a referencia corrigida pelo usuario.
- Leitura qualitativa: os dois erram termos tecnicos do dominio; o small os escreve de forma mais consistente.
- Trechos sem palavras: dos 16 de 5 s ou mais no base, 1 tinha som na maior parte (limiar de -35 dB); o small achou 11 palavras em 3 deles. Os dois maiores foram trabalho na tela, sem fala.
- Corte automatico (pausa de 0,4 s e folga de 80 ms) tiraria 8,1 min, 32% da reuniao. **Nao serve para gravacao de tela:** o que importa acontece no silencio.
- As estimativas anteriores, baseadas na fala sintetica, estavam erradas: o base levou o dobro do previsto, e o small custou 1,8x o base, nao cerca de 5x.

## Recomendacao
1. **Decisao 1 mantida: ffmpeg opcional por `HARNESS_FFMPEG_PATH`** para corte, concatenacao, composicao e audio. Motivos medidos: 2,5x mais rapido, saida direto em disco e entrada por seek sem carregar o arquivo. O `mediabunny` fica como alternativa sem instalacao para clipes curtos (ate ~90 s), nao como caminho principal.
2. **Camada de legenda por estado**, nao por quadro (Spike B). Confirma o desenho da 27.06.
3. **Motor de transcricao:** `faster-whisper` com `base` como padrao e `small` opcional, com `vad_filter`. Decidir o padrao so depois de medir com fala real.
4. **Duracao maxima:** 180 s como padrao configuravel no EP-27; 10 min foi medido e funciona ponta a ponta nas etapas de sonda, audio, transcricao e corte. Acima disso fica para o EP-28.
5. **Sonda (27.03):** recusar arquivos acima do limite, avisar fps variavel, rotacao e HDR, e reamostrar audio para 48 kHz estereo quando o caminho por `mediabunny` for usado. Nao ha detector de timestamps invalidos (ver a correcao no item 3 de Spike C).
6. **Servir arquivos grandes ao navegador por HTTP com `Range`**, nunca por `route.fulfill`.

## Pendente
- Transcricao com fala real em portugues (pedir um video de 1 a 2 min ao usuario).
- `whisper.cpp` (so se alguem compilar); GPU nao testada.
- Repetir as medidas 3 vezes antes de gravar numeros no ADR.
