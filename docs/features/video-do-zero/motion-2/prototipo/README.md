# Protótipo visual da F3 (EP-30.17)

Peça feita à mão para a pessoa aprovar o visual **antes** de construir o motor. É o roteiro fixo do benchmark ([§2](../motion-2-quality-benchmark.md)), 20 s, 1080x1920, 30 fps, sem som. Tudo é motion@1 válido (`validateMotion` sem erros nem avisos), sem JavaScript de animação, sem imagem nem vídeo: só HTML, CSS, SVG inline e ícones FontAwesome. Este README vira a especificação da F3: nomes de intenções e receitas seguem a [§3.1 e §3.2 do motion design](../motion-2-motion-design.md).

| Arquivo | O que é |
|---|---|
| [prototipo.html](prototipo.html) | Tela (camada de template): 5 cenas, tokens do perfil `editorial` |
| [prototipo.motion.json](prototipo.motion.json) | Linha do tempo motion@1 gerada pelas receitas |
| [prototipo.mp4](prototipo.mp4) | Exportação pelos serviços de produção (`runExport`) |
| `01-gancho.png` a `05-chamada.png` | Um quadro por cena, no momento mais expressivo |
| [tools/video-spike/proto-f3-render.js](../../../../../tools/video-spike/proto-f3-render.js) | Valida, grava o JSON, exporta MP4 e PNGs e mede quadros parados. Receitas em `proto-f3-recipes.js`, linha do tempo em `proto-f3-timeline.js` |

Rodar: `node tools/video-spike/proto-f3-render.js` (cerca de 4 min) ou `--png` (só os quadros).

## Números medidos

| Medida | Valor | Limite ou baseline |
|---|---|---|
| Trilhas | 70 | máx. 200 |
| Chaves | 195 | máx. 100 por trilha |
| Bytes gravados (`JSON.stringify(doc, null, 2)`) | 35.317 | máx. 65.536 |
| Curvas de easing | 3 (`out` `cubic-bezier(.16,1,.3,1)`, `pop` `cubic-bezier(.34,1.56,.64,1)`, `in` `cubic-bezier(.7,0,.84,0)`) mais `linear`, `steps()` e escada `linear()` como tempo | máx. 3 curvas (L12) |
| Tempo parado, `freezedetect n=-60dB d=0.3` | **0 %** (0 trechos) | baseline 91 %; gate F3 15 % |
| Tempo parado, `n=-40dB` (mais perceptivo) | 43 %, maior trecho 0,43 s | nada parado acima de 1 s |
| MP4 | 1080x1920, h264, 30 fps, 20,000 s, 600 quadros, 9,3 MB, 229 s de exportação | |

Leitura honesta: a -60 dB qualquer deriva de câmera conta como movimento; a -40 dB ainda nenhum trecho passa de 0,43 s.

## Cenas

| Cena | Tempo | Intenção | Template (slots) | Receitas | Entrada |
|---|---|---|---|---|---|
| 1 Gancho (bg-a) | 0 a 3,5 s | `hook` | `kinetic-question` (lead 2 linhas por palavra, sub 1 linha, focal-number "20" 260 px, focal-key "segundos?" 136 px, deco anel-timer) | `stagger-up`, `mask-up`, `pop-overshoot` + `scale-emphasis` no 20, `tracking-in` + `color-highlight` em "segundos?", `draw-line` (anel e sublinhado), `timer-head`, `camera-drift`, `parallax-bg` | primeira cena |
| 2 Pedido (bg-b) | 3,5 a 6,5 s | `demo` | `prompt-demo` (lead 2 linhas, focal-key "uma frase." 168 px, card com cabeçalho, prompt mono 2 linhas, botão, cursor) | `mask-up`, `pop-overshoot`, `draw-line`, `fade-up`, `type-chars`, `cursor-click`, `press`, `ripple`, `camera-drift` (assenta de 1,12 a 1) | `flash-cut` (acento 110 ms e corte) |
| 3 Roteiro (bg-c) | 6,5 a 12 s | `quantify` | `counter-bar` (lead 3 linhas, focal-counter 4 h a 2 min 224 px, barra, rótulo antes riscado, rótulo depois, faixa de 5 cartões, chip) | `mask-up`, `count-up` (escada ease-out), `bar-to` na mesma escada, `draw-line` (risco), `fill-steps`, `pop-overshoot`, `punch-zoom` quando o número chega, `grid-scroll` | `wipe-up` (cortina de baixo, cena anterior sobe 260 px) |
| 4 Aprovação (bg-b) | 12 a 16,5 s | `demo` | `approve-card` (lead por palavra, focal-key "um toque." 170 px, card com linhas do roteiro, toggle, carimbo, exportar com barra e meta) | `stagger-up`, `fade-up`, `cursor-click`, `toggle-flip`, `color-highlight` + `scale-emphasis` no toque, `stamp-drop`, `bar-to`, `camera-drift` | `whip-pan` (saída para a esquerda e entrada pela direita com blur 28 px) |
| 5 Chamada (bg-a) | 16,5 a 20 s | `cta` | `comment-cta` (lead "Comente" 156 px, campo com palavra-chave mono 150 px, sub, chip de recompensa) | `tracking-in`, `glow` (text-shadow e drop-shadow), `pop-overshoot`, `type-chars` + `blink`, `scale-emphasis`, `camera-drift` | `zoom-through` (cena 4 escala 1,7 com blur, cena 5 de 0,72 a 1) |

Fundo por cena (direção de arte A): carvão, creme, terracota alternados; blobs desfocados com deriva lenta, grade de pontos, linhas diagonais, grade que rola (cena 3), círculos de traço fino e raios (cena 5). Texto sempre entre y 220 e 1440 e x 64 a 1016.

## Receitas novas (fora do catálogo de 14 da §3.2)

`type-chars` (largura em `ch` com `steps(n)`, o cursor de texto acompanha), `color-highlight`, `tracking-in`, `glow`, `bar-to`, `fill-steps` (uma trilha `clip-path` com `steps(n)` preenche n cartões), `press`, `ripple`, `toggle-flip`, `stamp-drop`, `timer-head`, `grid-scroll`, e as transições `wipe-up` e `zoom-through`. `mask-up` ficou com **1 trilha por linha**: a janela com `overflow: hidden` é do template, não da trilha.

## Crítica e correções feitas

1. Passe 1: "uma frase." (190 px) saía pela borda direita; virou 168 px sem quebra. "com um toque." quebrava em duas linhas e o card cobria "toque"; o lead passou a "Você aprova com" (100 px) e o foco a "um toque." (170 px). O carimbo cobria o cabeçalho do card; desceu para as linhas do roteiro.
2. Passe 2: o cursor da cena 4 parava em cima de "exporta para o celular"; agora some ao se afastar. O brilho em "HARNESS" era cortado pelo `overflow: hidden` da digitação; foi para o campo (`filter: drop-shadow`) e para "Comente" (`text-shadow`).

## O que foi difícil ou impossível em motion@1

- **Uma trilha por alvo**: entrada, ênfase e cor do mesmo elemento precisam ser fundidas numa trilha; o compilador precisa de um construtor que junte chaves por alvo (feito em `createTimeline`). Câmera e transição exigem dois invólucros por cena (`sN` e `sN-cam`).
- **Uma curva por segmento para todas as propriedades**: não dá para ter opacidade linear e escala com overshoot no mesmo trecho.
- **Contador** não interpola número: é uma faixa de valores prontos (7 linhas); qualquer número exige gerar as linhas no template.
- **Digitação** só alinha por caractere em fonte mono; em fonte proporcional, `steps()` corta letras.
- **Brilho em texto dentro de `overflow: hidden`** é cortado; não há como trocar `overflow` pela linha do tempo.
- **Blur de movimento real** não existe; `filter: blur` na camada inteira aproxima o whip e pesa na exportação.
- **Trajetória curva** do cursor exige mais chaves (só linhas retas entre chaves); rotação em torno de um centro funciona por invólucro.
- **Perfil**: precisa de Fraunces itálico e JetBrains Mono 800, que o `editorial.json` ainda não carrega.
- Som fica para depois (o MP4 é mudo).
