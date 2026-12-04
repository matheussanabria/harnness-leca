# Harness Motion 2.0: benchmark de qualidade do vídeo gerado

Documento de planejamento. Nenhum código foi alterado. Define como medir se o Motion 2.0 melhorou o vídeo, com um vídeo de referência fixo, métricas automáticas, nota humana e regressão.

Rótulos usados em todas as tabelas: **Implementado e comprovado**, **Implementado, não validado**, **Parcialmente implementado**, **Planejado**, **Recomendação nova**.

Links com linha são relativos a esta pasta (`docs/features/video-do-zero/motion-2/`).

## 1. Baseline: o que o primeiro vídeo mede hoje

Fonte: [primeiro-video/](../primeiro-video/) (oito quadros `0*.png` vistos como imagem, MP4, [resultado.json](../primeiro-video/resultado.json), [README](../primeiro-video/README.md)). As medidas de `ffprobe` e `freezedetect` abaixo foram feitas agora sobre o MP4 do baseline (`freezedetect n=-60dB d=0.3`).

### 1.1 Fatos medidos

| Item | Valor | Origem |
|---|---|---|
| Duração, quadros, tamanho | 35 s, 1050 quadros, 1080x1920, 30 fps, 533 534 bytes (cerca de 122 kbps) | [resultado.json](../primeiro-video/resultado.json), `ffprobe` |
| Trilhas do MP4 | Somente vídeo (H.264 High, yuv420p). Nenhuma trilha de áudio | `ffprobe` |
| `moov` antes de `mdat` | Sim (`moov` no byte 36), ou seja, toca sem baixar tudo | `ffmpeg -v trace` |
| Tempo de exportação | 140,7 s, ou 4,0 s de exportação por segundo de vídeo | [resultado.json](../primeiro-video/resultado.json) |
| Tempo parado | 31,8 s dos 35 s (cerca de 91%) em 24 trechos sem mudança de pixel acima de 0,3 s | `freezedetect` |
| Receitas de movimento | 5 blocos (`kinetic-caption`, `step-number`, `chip`, `prompt-typewriter`, `cta-comment`), 8 cenas, corte seco com troca de fundo | [first-video.js:5-30](../../../../tests/helpers/first-video.js) |
| Fundos | 3 (`bg-a`, `bg-b`, `bg-c`) alternando; preset único `editorial` | [editorial.json](../../../../ui/server/services/video-style-presets/editorial.json) |
| Escala de texto declarada | small 34, medium 58, large 112 px no quadro de 1080 | [editorial.json:14](../../../../ui/server/services/video-style-presets/editorial.json) |
| Área segura declarada | topo 8%, base 12%, laterais 7% | [editorial.json:15](../../../../ui/server/services/video-style-presets/editorial.json) |

### 1.2 O que se vê nos quadros (observação visual, não medida)

- Cena 1 e cena 6: uma linha de legenda no centro de um quadro de 1920 px de altura. Mais de 85% do quadro é fundo liso.
- Cena 5: bloco de prompt e duas etiquetas no meio, número "03" no topo e legenda embaixo; três faixas de vazio de cerca de 500 px entre eles. Composição sem hierarquia: tudo flutua.
- Cena 2: o texto de apoio do chip (`cria um video sobre o harness`) parece bem menor que o `small` de 34 px declarado. Precisa ser medido, não presumido.
- Todos os textos estão sem acento (`video`, `Voce`, `propoe`, `aprova`): vem direto de [first-video.js:8-28](../../../../tests/helpers/first-video.js). É a origem concreta da queixa de "texto sem gramática".
- Cena 6: palavra de destaque `toca` em #1C1B1A sobre #B84626. Pelo cálculo da razão de contraste WCAG fica em torno de 3,2:1; passa o mínimo de 3 para destaque, mas por pouco.
- README diz "pendente CP-29", mas [_status.md:7](../_status.md) registra a 30.06 como aceita em 2026-12-03 após a pessoa assistir o MP4. O README está desatualizado.

### 1.3 Baseline por critério

| Critério | O que o baseline prova hoje | Rótulo |
|---|---|---|
| Motion | Trilhas válidas, visibilidade por cena, corte sem quadro intermediário (CP-18/19). Repetição e tempo parado nunca foram medidos; medida agora: 91% parado | Implementado e comprovado (validade); Recomendação nova (qualidade) |
| Composição | Texto de pior caso de cada bloco dentro da área segura num Chrome real (CP-14). Equilíbrio e espaço vazio não são medidos | Implementado e comprovado (área segura); Recomendação nova (equilíbrio) |
| Tipografia | Contraste texto 4,5 e destaque 3 validado no perfil; fontes de licença aberta. Tamanho mínimo real no quadro não é medido | Implementado e comprovado (contraste); Implementado, não validado (legibilidade no celular) |
| Direção de arte | Um preset, três fundos, três famílias de fonte. Sem ilustração, ícone, textura nem regra de uso do destaque | Parcialmente implementado |
| Narração | Baseline mudo. Voz local (Microsoft Maria, pt-BR) existe só no spike; qualidade percebida como robótica | Implementado, não validado |
| Sincronização | Primeira palavra a 9 ms do início da fala em uma frase de 8 palavras; erro por palavra de -170 a +200 ms contra energia do áudio, sem marcação manual | Parcialmente implementado |
| Áudio | Sem trilha no MP4. Efeitos sintetizados existem; `sfx` fica gravado mas não toca; mix e música são história 30.09 | Planejado |
| Exportação | `ftyp`, 1080x1920, duração com tolerância de um quadro e 1050 quadros comprovados | Implementado e comprovado (vídeo); Planejado (áudio) |
| Reprodução no Atelier | Player testado em navegador sem janela (CP-18/19). Reprodução dentro do Atelier com som não foi validada | Implementado, não validado |

### 1.4 O que os testes existentes verificam exatamente

| Verificação | Onde | Rótulo |
|---|---|---|
| Pedido vira roteiro aprovado e depois 8 cenas; `duration` do motion = 35 000 ms; tamanho 1080x1920 | [video-scenes-first-video.test.js:44-59](../../../../tests/video-scenes-first-video.test.js) | Implementado e comprovado |
| Arquivo começa com `ftyp`; trilha primária 1080x1920; duração com tolerância de 1/30 s; 1050 quadros | [video-scenes-first-video.test.js:66-74](../../../../tests/video-scenes-first-video.test.js) | Implementado e comprovado |
| Quadro preenche a janela sem margem (origem 0,0) | [video-scenes-first-video.test.js:83-84](../../../../tests/video-scenes-first-video.test.js) | Implementado e comprovado |
| Por cena: PNG com mais de 8000 bytes (não em branco) e texto da cena presente no DOM | [video-scenes-first-video.test.js:96-97](../../../../tests/video-scenes-first-video.test.js) | Implementado e comprovado |
| Não verifica: posição do texto, tamanho, sobreposição, contraste real, movimento, áudio | (lacuna) | Recomendação nova |
| Alinhamento de palavras, início da fala, voz real (primeira palavra a no máximo 80 ms do início), fala não cortada, cena nunca menor que seus blocos | [video-scenes-timing.test.js:39-182](../../../../tests/video-scenes-timing.test.js), real em [147-169](../../../../tests/video-scenes-timing.test.js) | Implementado e comprovado (uma frase) |
| Texto de pior caso dentro da área segura | [video-blocks-layout.test.js:25](../../../../tests/video-blocks-layout.test.js) | Implementado e comprovado |
| Medida de sincronização real: `times` 210, 600, 940, 1240, 1320, 1780, 2260, 2380 ms; início 201,3 ms; desvio 8,7 ms | [sync-real.json](../audio-spike/sync-real.json) | Implementado e comprovado (uma amostra) |
| Volume integrado alvo -16 LUFS ±2 em vídeo gravado, congelamento e caixa de legenda | [video-check-rules.service.js:9-10](../../../../ui/server/services/video-check-rules.service.js), [video-check.service.js:108-113](../../../../ui/server/services/video-check.service.js) | Implementado e comprovado (EP-27); não ligado ao vídeo gerado |

## 2. Vídeo de benchmark (cerca de 20 s)

Mesmo roteiro e mesma ordem de cenas em toda comparação futura. Tema: o próprio Harness, para reaproveitar o preset `editorial` e o vocabulário do baseline, mas com texto acentuado e gramatical.

### 2.1 Roteiro fixo (pt-BR, 47 palavras)

| Cena | Fala | Palavras |
|---|---|---|
| Gancho | "Quanto tempo você gasta para editar um vídeo de vinte segundos?" | 11 |
| Beat 1 | "Com o Harness, basta pedir em uma frase." | 8 |
| Beat 2 | "O agente escreve o roteiro e monta tudo em dois minutos." | 11 |
| Beat 3 | "Você aprova com um toque e exporta para o celular." | 10 |
| CTA | "Comente HARNESS e receba o passo a passo." | 7 |

Texto contínuo: "Quanto tempo você gasta para editar um vídeo de vinte segundos? Com o Harness, basta pedir em uma frase. O agente escreve o roteiro e monta tudo em dois minutos. Você aprova com um toque e exporta para o celular. Comente HARNESS e receba o passo a passo."

Regras do roteiro: acentuação completa na legenda e na fala; frases de até 11 palavras; números por extenso na fala e em algarismos na tela (20 s, 2 min); "Harness" com pronúncia registrada junto do arquivo de voz (a voz local pode falar o nome em inglês; escrever a grafia fonética apenas na fala, nunca na legenda). Cerca de 2,4 palavras por segundo de fala, mais pausas, fecha em 20 s.

### 2.2 Cenas e intenção

| Cena | Tempo | O que aparece | Intenção | Cobre |
|---|---|---|---|---|
| 1 Gancho | 0,0 a 3,5 s | Tipografia cinética palavra a palavra; "vinte segundos" em destaque com entrada diferente das demais palavras | Prender em menos de 1 s com pergunta | Tipografia cinética |
| 2 Pedido | 3,5 a 6,5 s | Campo de prompt digitando "cria um vídeo de 20 segundos"; cursor; clique no botão | Mostrar a facilidade: uma frase | Elemento de UI; sfx `typing` e `click` |
| 3 Roteiro | 6,5 a 12,0 s | Infográfico: barra longa "4 h" que encolhe até a barra curta "2 min"; contador numérico animado; legenda curta | Provar o ganho com um número | Número e infográfico; sfx `pop` no número |
| Transição | 12,0 s (cerca de 400 ms) | Deslize ou cortina do infográfico para a tela do celular | Marcar a virada para o passo humano | Uma transição; sfx `whoosh` |
| 4 Aprovação | 12,0 a 16,5 s | Moldura de celular com cartão de roteiro; botão "Aprovar" tocado; selo "Pronto" e ícone de exportar | Mostrar o controle da pessoa | Elemento de UI; sfx `click` e `stamp` |
| 5 CTA | 16,5 a 20,0 s | Campo de comentário com "HARNESS" digitando e selo "o passo a passo" | Uma ação só | Tipografia, UI; sfx `pop` |

Trilha: música instrumental própria ou de licença livre registrada, de 20 s com fade de 1 s no fim, presente do início ao fim (sem trecho de silêncio acima de 0,8 s).

### 2.3 Cobertura e o que falta no motor

| Elemento do benchmark | Estado no motor | Rótulo |
|---|---|---|
| Tipografia cinética palavra a palavra | Bloco `kinetic-caption` com `accentWords` e `wordTimes` | Implementado e comprovado |
| Campo de prompt digitando | Bloco `prompt-typewriter` | Implementado e comprovado |
| Campo de comentário e selo | Bloco `cta-comment` | Implementado e comprovado |
| Número em destaque | Bloco `step-number` (numeral com rótulo) | Parcialmente implementado: sem contador animado nem barras |
| Infográfico de barras comparativas | Não existe bloco | Recomendação nova |
| Moldura de celular com botão tocado e cursor | Não existe bloco | Recomendação nova |
| Transição deslize ou cortina | Hoje só corte seco com troca de fundo (CP-19 exige nenhum quadro intermediário) | Recomendação nova (o CP-19 passa a valer só para cortes secos) |
| `sfx` por cena | Campo validado e gravado em [video-scenes-schema.service.js:88-92](../../../../ui/server/services/video-scenes-schema.service.js), não toca na exportação | Parcialmente implementado |
| Música e mixagem com ducking | ADR-024 decidiu "sem música ainda" ([ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md), linhas 8 e 40) | Planejado (30.09) |

## 3. Critérios, métricas, limiares e como calcular

Convenção: **Auto** roda sem pessoa e gera número; **Humano** é a nota de 1 a 5 da seção 3.9. Limiares valem para o benchmark de 20 s em 1080x1920 e 30 fps. Valores marcados "baseline" saem do MP4 atual e viram o piso a superar.

### 3.1 Motion

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Receitas distintas de movimento (chave: propriedades animadas, curva, duração arredondada a 50 ms) | no mínimo 6; nenhuma receita em mais de 35% dos elementos animados | Percorrer as trilhas do `video.motion.json` compilado; sem navegador |
| Tempo com algo se movendo | no mínimo 85% da duração (baseline 9%) | `ffmpeg` com `freezedetect=n=-60dB:d=0.3`; somar `freeze_duration`; ou diferença de quadros a 10 fps |
| Maior trecho estático contínuo | no máximo 1,2 s (baseline: trechos acima de 3 s) | Mesmo `freezedetect`, maior `freeze_duration` |
| Entradas por cena com mais de um tipo de entrada | no mínimo 2 tipos por cena | Contar receitas por `sc*` na mesma varredura |
| Quadros pretos ou em branco | 0 | `blackdetect` e o teste de PNG maior que 8000 bytes já existente |

Baseline: o primeiro vídeo fica cerca de 91% parado (9% com movimento). Portões: abaixo de 40% parado é o gate intermediário da F1; no máximo 15% parado (85% em movimento) é o gate da F3.

Nota humana (Motion), anchors na seção 3.9.

### 3.2 Composição

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Elementos fora da área segura em qualquer instante. Limites lidos do `safeArea` do perfil (padrão da D1: topo 220 px, base 480 px, laterais 64 px em 1080x1920; os 8/12/7% anteriores eram só a proposta inicial) | 0 | DOM sem janela: `seek(t)` a cada 250 ms, `getBoundingClientRect` de todo `[data-pid]` com texto, comparar com `safeArea` do perfil |
| Pares de caixas de texto sobrepostos | 0 | Mesma varredura, interseção de retângulos |
| Maior faixa horizontal vazia durante a cena | no máximo 35% da altura (baseline: cerca de 26% por faixa, 3 faixas na cena 5, e mais de 85% nas cenas de uma linha) | Projeção vertical das caixas ocupadas por `seek` de fim de cena |
| Elementos focais simultâneos | no máximo 3 por cena | Contar caixas visíveis com opacidade 1 |
| Centro de massa do conteúdo | dentro de 8% do centro horizontal e entre 30% e 70% vertical | Média ponderada pela área das caixas |

### 3.3 Tipografia

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Menor fonte no quadro de 1080 px | no mínimo 44 px (cerca de 16 pt num celular de 390 pt de largura, fator 2,77) e legenda principal no mínimo 64 px | `getComputedStyle().fontSize` de todo nó com texto visível, em cada `seek` |
| Razão entre maior e menor fonte da cena | entre 2 e 6 | Mesma varredura |
| Contraste texto e fundo | texto no mínimo 4,5:1; destaque no mínimo 3,5:1 (hoje o piso é 3) | Fórmula WCAG já em [video-style-profiles.service.js:13](../../../../ui/server/services/video-style-profiles.service.js), aplicada à cor calculada de cada nó sobre o fundo da cena |
| Caracteres por linha | no máximo 32 | Contar por linha renderizada (`Range.getClientRects`) |
| Palavras por tela de legenda | no máximo 7 | Contar palavras visíveis por `seek` |
| Fontes carregadas e acentos renderizados | `document.fonts.check` verdadeiro para cada família; nenhum glifo de reserva | `document.fonts` mais teste dos caracteres `áàâãéêíóôõúç` |

### 3.4 Direção de arte

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Cores fora dos tokens do perfil | 0 no DOM; no máximo 3% dos pixels fora da paleta com ΔE maior que 6 | Auditar `color`, `background`, `border` calculados contra `backgrounds`; amostragem de quadros com agrupamento de cores |
| Raios de borda, espaçamentos e sombras distintos | no máximo 2 raios e 6 espaçamentos de uma escala fixa | Auditar propriedades calculadas |
| Famílias de fonte em uso | no máximo 3, todas do perfil | `fontFamily` calculada |
| Palavras de destaque por frase | no máximo 1 | Contar `accentWords` renderizadas por bloco |
| Ícones | só FontAwesome `fa-solid` ou `fa-regular`; 0 emojis | Procurar pontos de código de emoji no DOM (regra do projeto) |

Nota humana (Direção de arte): o que não vira número é coerência de gosto; vem só da avaliação.

### 3.5 Narração

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Erros gramaticais e de acentuação no roteiro fixo | 0 | Revisor de pt-BR local (por exemplo LanguageTool offline) mais conferência humana única do roteiro; guarda o roteiro aprovado por hash |
| Ida e volta por reconhecimento (WER entre roteiro e o que o reconhecedor ouve) | no máximo 5% | Transcrever a voz com o motor local da 27.04 e comparar por palavras |
| Palavras por segundo na fala | entre 2,2 e 3,0 | Palavras do roteiro dividido pelo trecho de fala medido ([video-audio-onset.service.js](../../../../ui/server/services/video-audio-onset.service.js)) |
| Pausa entre frases | entre 250 e 600 ms | Lacunas de energia entre os trechos de fala |
| Fala cortada no fim da cena | 0 | Já comprovado em [video-scenes-timing.test.js:147-169](../../../../tests/video-scenes-timing.test.js); manter |
| Legenda igual ao roteiro aprovado | 100% das palavras | Comparar texto do DOM com o roteiro |

Naturalidade da voz (robótica ou não) só se mede por pessoa: nota 1 a 5, pergunta isolada.

### 3.6 Sincronização

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Erro de entrada de cada palavra contra marcação manual (ms) | p50 até 60 ms; p95 até 120 ms (hoje -170 a +200 ms, sem marcação) | `wordTimes` do documento contra o arquivo de marcas da seção 6 |
| Primeira palavra de cada frase contra início de fala | até 80 ms (já exigido para a primeira da cena; baseline medido: 9 ms) | `speechOnsetMs` por frase; custa zero marcação manual |
| Palavras aparecendo antes de serem faladas | no máximo 5% com adiantamento acima de 40 ms | Mesmo cálculo com sinal; adiantado é pior que atrasado |
| Efeito sonoro contra o evento visual | até 1 quadro (33 ms) | Instante do `sfx` no mix contra o quadro em que o elemento muda (diferença de quadros) |

### 3.7 Áudio

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| Volume integrado do MP4 final | -16 LUFS ±1 (o verificador atual aceita ±2) | `ffmpeg -af ebur128` como já em [video-check.service.js:108](../../../../ui/server/services/video-check.service.js) |
| Pico real (true peak) | no máximo -1 dBTP | `ebur128=peak=true` |
| Faixa de loudness (LRA) | no máximo 8 LU | `ebur128` |
| Diferença voz menos música durante a fala | entre 14 e 22 LU | Medir curto prazo (3 s) da trilha de voz isolada e da trilha de música isolada nos intervalos de fala; o Harness mixa, então tem os stems |
| Música cobrindo o vídeo todo | sem silêncio acima de 0,8 s; fade final de 1 s | `silencedetect=n=-50dB:d=0.8` |
| Amostras estouradas (clipping) | 0 | `astats`, contador de picos em 0 dBFS |
| Efeitos 3 dB abaixo do pico da voz | sim | `astats` por trilha |

### 3.8 Exportação

| Métrica automática | Limiar | Como calcular |
|---|---|---|
| MP4 com trilha de vídeo e de áudio | as duas presentes (baseline: só vídeo) | `ffprobe -show_streams` ou mediabunny (`getPrimaryVideoTrack` e `getPrimaryAudioTrack`) |
| Duração de vídeo menos duração de áudio | no máximo 1 quadro (33 ms) | `ffprobe` por trilha |
| Quadros = fps vezes duração | exatamente 600 (30 fps, 20 s) | Contar quadros (baseline: 1050 de 35 s, já comprovado) |
| Resolução e taxa constante | 1080x1920, 30 fps constante | `ffprobe` (`r_frame_rate` igual a `avg_frame_rate`) |
| Compatibilidade de celular | H.264 High ou Main, yuv420p, AAC LC 44,1 ou 48 kHz, `moov` antes de `mdat` | `ffprobe`; ordem dos átomos por leitura de cabeçalho |
| Tamanho e taxa | até 8 MB e áudio de 128 kbps ou mais | Tamanho do arquivo |
| Tempo de exportação | no máximo 4,0 s por segundo de vídeo, ou 80 s para 20 s (baseline 4,0), com áudio incluído | Cronometrar `runExport` |
| Quadros congelados ou pretos | 0 acima do limiar da seção 3.1 | `freezedetect` e `blackdetect` |

### 3.9 Régua humana (nota de 1 a 5, com âncoras)

| Critério | 1 | 3 | 5 |
|---|---|---|---|
| Motion | Quase tudo parado; mesma animação em todo lugar; parece slide | Há movimento, mas a mesma entrada se repete e há pausas longas | Entradas variadas, ritmo guiado pela fala, nada parado por mais de um segundo, sem excesso que canse |
| Composição | Elementos soltos, vazio grande, algo cortado ou sobreposto | Legível, mas sem hierarquia clara; um ou dois vazios estranhos | Cada cena tem um foco claro, espaço bem distribuído, respiro intencional |
| Tipografia | Preciso aproximar o celular para ler; destaque some no fundo | Lê sem esforço em boa luz; um texto ainda pequeno | Lê no relance, com sol, de braço esticado; hierarquia óbvia; acentos corretos |
| Direção de arte | Parece montagem de modelos sem relação | Paleta coerente, mas sem identidade; elementos de estilos diferentes | Parece de uma marca: paleta, formas, ícones e movimento seguem a mesma regra |
| Narração | Robótica, erros de português ou de pronúncia que distraem | Compreensível; entonação plana; um deslize de pronúncia | Natural, gramatical, ritmo agradável; eu ouviria até o fim |
| Sincronização | Palavra, som e imagem claramente fora de sincronia | Notável em um ou dois pontos | Não noto: palavra aparece junto da fala, som cai no gesto |
| Áudio | Sem som, ou voz encoberta, estouro, volume desigual | Voz clara; música ou efeito um pouco alto ou fraco | Mix limpo: voz sempre inteligível, música apoia, efeitos pontuam, volume de rede social |
| Exportação | Não toca no celular, trava, corta, ou áudio e vídeo se afastam | Toca, mas demora a iniciar ou há um pequeno corte | Toca na hora em qualquer celular, do primeiro ao último quadro, sem diferença entre áudio e vídeo |

## 4. Protocolo de avaliação humana

Um MP4 exportado, sozinho, **não é aprovação**. Exportar prova que o arquivo existe e toca; não prova que o vídeo está bom. A aceitação exige as três portas abaixo, nesta ordem, e as três ficam registradas.

### 4.1 Portas de aceite

| Porta | Quem | Critério | Registro |
|---|---|---|---|
| 1. Automática | O pipeline | Todos os limiares das seções 3.1 a 3.8 passam e o relatório é anexado | Relatório JSON e markdown ao lado do MP4 |
| 2. Humana cega | Avaliadores (4.2) | Regra de passagem (4.4) | Planilha de notas e resumo |
| 3. Aceite do responsável | A pessoa dona do produto | Assistiu no celular e aceitou (modelo do CP-29 da 30.06) | Linha em [_status.md](../_status.md) com data |

### 4.2 Montagem do teste

- Comparação A/B cega entre a **base atual** (B0) e o **Motion 2.0** (N).
- B0 não é o `primeiro-video.mp4` (35 s, mudo, outro roteiro). B0 é **o motor atual renderizando o roteiro de benchmark**, com a voz local da 30.08 e sem música. Assim muda só o motor e a comparação é justa. O primeiro vídeo fica como referência histórica.
- Rótulos X e Y sorteados por avaliador; nomes de arquivo sem pista; metadados limpos; mesma taxa de bits de áudio e vídeo nas duas versões para não premiar tamanho.
- Aparelho: celular real na vertical, tela de 6 a 6,7 pol, brilho em 70%, volume em 50%, no alto-falante e depois com fones. Nunca no monitor.
- Local: um app de vídeo simples ou o Atelier em modo de reprodução. O Atelier também precisa ser testado como reprodução com som, hoje não validada.

### 4.3 Quem e quantos

| Papel | Quantidade | Observação |
|---|---|---|
| Avaliador do público-alvo (criador de conteúdo de rede social) | no mínimo 3 | Não podem ter feito o motor nem o roteiro |
| Avaliador do time | 2 | Um de produto ou design e um de engenharia, para pegar defeito técnico |
| Total | 3 a 5 avaliadores (D8 em aberto) | Cada um dá nota de 1 a 5 em cada critério, mais uma pergunta "qual você postaria" |
| Autor do motor | 0 | Não vota; só observa e anota |

Ordem: cada avaliador vê X e Y duas vezes (primeiro sem som, depois com som), e só então pontua. Sem discussão antes de pontuar.

### 4.4 Regra de passagem

Todas as condições precisam valer:

1. A mediana das notas do N é no mínimo 4 em **cada** um dos oito critérios.
2. Nenhum critério tem mediana do N menor que a do B0.
3. Nenhum critério recebe nota 2 ou menor de dois avaliadores ou mais.
4. Pelo menos 80% dos avaliadores (3 a 5, D8) escolhem o N em "qual você postaria".
5. A porta 1 (automática) passou integralmente e a porta 3 (aceite) foi registrada.

Se um critério falhar, a falha vira história com o critério, a nota e o comentário literal. Não se compensa nota baixa em um critério com nota alta em outro.

## 5. Plano de regressão

### 5.1 Testes existentes que precisam continuar passando

| Teste | Protege | Observação |
|---|---|---|
| [video-scenes-first-video.test.js](../../../../tests/video-scenes-first-video.test.js) | Cadeia completa do primeiro vídeo até o MP4 de 35 s | Lento (cerca de 2,5 min) e exige Chrome; manter como está para o motor antigo continuar compatível |
| [video-scenes-timing.test.js](../../../../tests/video-scenes-timing.test.js) | CP-30 a CP-33, alinhamento, início da fala, cena nunca menor que seus blocos | A voz real pula sem motor local |
| [video-scenes-schema.test.js](../../../../tests/video-scenes-schema.test.js), [video-scenes-compile.test.js](../../../../tests/video-scenes-compile.test.js), [video-scenes-store.test.js](../../../../tests/video-scenes-store.test.js), [video-scenes-tools.test.js](../../../../tests/video-scenes-tools.test.js) | Contrato `video-scenes@1`, compilador, armazenamento, ferramentas do agente | Blocos e transições novos entram como acréscimo ao contrato, sem quebrar documentos antigos |
| [video-blocks.test.js](../../../../tests/video-blocks.test.js), [video-blocks-layout.test.js](../../../../tests/video-blocks-layout.test.js) | Blocos puros, determinismo por bloco, área segura | Todo bloco novo ganha o mesmo par de testes |
| [video-style-profiles.test.js](../../../../tests/video-style-profiles.test.js) | Contraste, tokens, escala, área segura | Subir o piso de fonte para 44 px aqui, não em outro lugar |
| [video-scenes-player.test.js](../../../../tests/video-scenes-player.test.js) | CP-18 e CP-19 (ordem das cenas; corte sem quadro intermediário) | O CP-19 passa a valer só para cenas com corte seco |
| `tests/motion-*.test.js`, [prototype-motion-export.test.js](../../../../tests/prototype-motion-export.test.js) | Runtime e exportação de movimento (ADR-018) | A trilha de áudio é acréscimo; exportação sem áudio continua válida |
| [video-check.test.js](../../../../tests/video-check.test.js) | Verificador de vídeo gravado (EP-27) | Reaproveitar `ebur128` e `freezedetect`, sem alterar o comportamento atual |

### 5.2 Quadros de referência (golden frames)

| Item | Regra |
|---|---|
| Instantes fixos (ms) | 1500, 3400, 5500, 8500, 11900, 12200 (meio da transição), 14500, 16400, 19000, 19900. Cada instante cai no fim da entrada dos blocos da cena, como o teste atual já faz ao usar "fim da cena menos 300 ms" |
| Como capturar | `__harnessMotion.seek(ms)` e `page.screenshot`, o mesmo caminho do [teste do primeiro vídeo](../../../../tests/video-scenes-first-video.test.js) (linhas 87-89) |
| Comparação | Por quadro: no máximo 0,5% dos pixels diferentes (cerca de 10 400 de 2 073 600) com limiar de cor por pixel de 0,1; qualquer diferença maior reprova |
| Estabilidade | Chrome e fontes fixados na versão registrada junto aos arquivos; mudança de versão regenera os quadros com revisão humana |
| Atualização | Só com um comando explícito de regeneração e a nova imagem anexada à mudança. Nunca automática |
| Onde ficam | Pasta de arquivos de teste do benchmark, junto do roteiro e do `docs/mapa` correspondente |

### 5.3 Determinismo

| Verificação | Regra | Rótulo |
|---|---|---|
| Compilar o mesmo documento duas vezes | HTML e `motion` byte a byte iguais e mesmo `sha256` | Parcialmente implementado: determinismo por bloco existe ([video-blocks.test.js](../../../../tests/video-blocks.test.js)) e o compilador é puro ([video-scenes-compile.test.js:2](../../../../tests/video-scenes-compile.test.js)); falta o teste de documento inteiro com `sha256` |
| Mesmo instante, mesmo PNG | `seek(t)` duas vezes e em ordem diferente (para frente e para trás) dá o mesmo hash | Recomendação nova |
| Áudio reproduzível | Mesmo roteiro e mesma voz dão o mesmo PCM (hash); os efeitos sintetizados já são determinísticos por construção | Recomendação nova (voz); Implementado, não validado (efeitos) |
| Exportação repetida | Mesmos quadros (contagem e hash de cada 30º quadro); bytes do MP4 podem variar com o codificador, por isso não se compara o arquivo inteiro | Recomendação nova |
| Mapa e registro | Arquivos novos entram no mapa (`docs/mapa/backend/video/video-scenes.md`) e `node tools/mapa.js check` passa | Planejado (regra do projeto) |

## 6. Marcação manual necessária (verdade de campo da sincronização)

Sem marcação humana não existe erro "p50 e p95 em ms". Hoje só há a energia do áudio como referência ([resumo-para-revisao.md:44](../resumo-para-revisao.md) registra essa lacuna).

### 6.1 O que marcar

- Uma única voz fixa do roteiro de benchmark, gerada uma vez e **congelada** como arquivo de teste (cerca de 20 s de fala).
- Para cada uma das 47 palavras: o instante, em ms, em que o som da palavra começa. Só o início; fim de palavra não entra nas métricas.
- As marcas ficam em um arquivo JSON com o `sha256` do áudio. Se a voz mudar, as marcas deixam de valer e a comparação por palavra é recalculada (ver 6.3).

### 6.2 Como produzir barato

1. Rodar o alinhador atual (transcrição local) para gerar as 47 marcas candidatas.
2. Abrir uma página de marcação simples (Recomendação nova, uma página HTML com forma de onda e botão de tocar a 0,5x) em que a pessoa só **corrige** as palavras erradas, arrastando a marca; corrigir é mais rápido que marcar do zero.
3. Alternativa sem ferramenta nova: Audacity com marcadores de rótulo, exportar as etiquetas.
4. Duas pessoas marcam em separado, cerca de 15 a 20 minutos cada. A verdade de campo é a média das duas. Se a mediana da diferença entre as duas passar de 30 ms, refazer as palavras divergentes juntos.
5. Registrar quem marcou, quando e a ferramenta.

### 6.3 Marcação que não precisa de pessoa

| Quando | O que usar |
|---|---|
| Voz trocada ou roteiro novo | Início de cada **frase** pela energia do áudio (`speechOnsetMs`, a precisão medida foi de 9 ms): dá p50 e p95 por frase sem marcação |
| Verificação de sanidade | Marcas manuais antigas servem como referência de ordem; palavras nunca podem voltar no tempo (já testado) |
| Conferência amostral | A cada nova voz, uma pessoa marca só 10 palavras espalhadas, para validar o proxy de energia |

## 7. Ordem sugerida de trabalho

| Passo | Entrega | Rótulo |
|---|---|---|
| 1 | Congelar o roteiro e o documento de cenas do benchmark em um arquivo de teste e renderizar o B0 com o motor atual | Recomendação nova |
| 2 | Escrever o medidor automático (DOM, `ffprobe`, `freezedetect`, `ebur128`) e rodá-lo no B0 para registrar os pisos reais | Recomendação nova |
| 3 | Congelar a voz e produzir as marcas manuais | Recomendação nova |
| 4 | Implementar o Motion 2.0 até o N passar a porta 1 | Planejado |
| 5 | Teste cego com 3 a 5 avaliadores (D8 em aberto) e aceite do responsável | Planejado |

Pendências conhecidas que este plano não resolve: a pessoa ainda não ouviu e aprovou a voz local (o autor do spike não pôde julgar de ouvido); a reprodução do Atelier com som não foi validada; música e mixagem dependem da história 30.09.
