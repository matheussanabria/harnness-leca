# Motion 2: motion design, composição e direção de arte para vídeos do zero

Análise e especificação (nenhum código foi alterado). Data: 2026-12-03. Escopo: por que o primeiro vídeo ficou fraco e o que construir para que o agente produza motion adequado à narrativa.

Evidência: links relativos a esta pasta. Rótulos usados em todo o documento: **Implementado e comprovado**, **Implementado, não validado**, **Parcialmente implementado**, **Planejado**, **Recomendação nova**.

## 0. Diagnóstico do primeiro vídeo

Fonte: os 8 quadros [01-abertura](../primeiro-video/01-abertura.png) a [08-chamada](../primeiro-video/08-chamada.png), o [README](../primeiro-video/README.md) e o documento de cenas [first-video.js](../../../../tests/helpers/first-video.js). Compilei o documento (somente leitura): 8 cenas, 35 s, **60 trilhas, 176 chaves, 29 KB** de motion@1; propriedades usadas: apenas `opacity`, `transform`, `width`, `clip-path`; easings usados: `ease-out`, um `cubic-bezier(0.2, 0.9, 0.3, 1)` e `step-end`.

| Queixa | O que os quadros mostram | Causa no código |
|---|---|---|
| Pouca animação, repetitiva | Todo bloco entra com um tween de 2 chaves (fade + deslocamento 18 a 40 px, 220 a 450 ms) e depois fica parado até o corte. Sem espera ativa (hold), sem saída, sem movimento secundário. | [kinetic-caption.js:38-41](../../../../ui/server/services/video-blocks/kinetic-caption.js), [chip.js:22-25](../../../../ui/server/services/video-blocks/chip.js), [step-number.js:18-27](../../../../ui/server/services/video-blocks/step-number.js): cada bloco tem a sua animação fixa, escrita à mão |
| Composição bagunçada | [05-cenas](../primeiro-video/05-cenas.png): numeral no topo, cartão no centro, legenda embaixo, três elementos sem relação, cada um num "slot" independente e 60% da tela vazia. [06-player](../primeiro-video/06-player.png) e [01-abertura](../primeiro-video/01-abertura.png): uma linha de 58 px no meio de 1080x1920. | [common.js:20-24](../../../../ui/server/services/video-blocks/common.js) (3 faixas verticais fixas) e [common.js:90-100](../../../../ui/server/services/video-blocks/common.js) (`inSlot` só centraliza; não existe hierarquia, foco nem grade) |
| Texto pequeno | Rótulo "SKILL" 17 px, comando mono 21 px, etiquetas 24 px, recompensa 25 px, legenda 58 px. Em celular (1080 px mostrados em cerca de 390 pt) 21 px viram 7,6 pt. | `textScale` small 34 / medium 58 / large 112 em [editorial.json:14](../../../../ui/server/services/video-style-presets/editorial.json) e multiplicadores 0,5 a 0,75 em [chip.js:17,20](../../../../ui/server/services/video-blocks/chip.js), [prompt-typewriter.js:63](../../../../ui/server/services/video-blocks/prompt-typewriter.js), [cta-comment.js:22](../../../../ui/server/services/video-blocks/cta-comment.js) |
| Sem direção de arte | Há um preset (3 fundos, 3 fontes), mas nada define fundo texturizado, grafismo, ritmo nem como o fundo se relaciona com a cena. A única "direção" é alternar bg-a/b/c. | [video-style-profiles.service.js](../../../../ui/server/services/video-style-profiles.service.js) valida só cores, fontes, escala e margem; a referência cita textura de fundo ([estudo](../../../../projects/harness-leca/context/ep30-visual-references.md), "Common patterns") e nenhum bloco a implementa |
| Legenda dentro da zona coberta pela interface | Legendas em y de cerca de 1640 a 1690 em 1920. A faixa inferior das plataformas começa perto de y = 1250 (seção 4.2). | `bottom` do slot vai até 0,88 e a margem do perfil é 0,12 ([editorial.json:15](../../../../ui/server/services/video-style-presets/editorial.json)); a regra de zona segura de legendas (y de 220 a 1500) existe só para vídeo gravado em [video-check-rules.service.js:11](../../../../ui/server/services/video-check-rules.service.js) e não vale para cenas |

Conclusão: o problema não é falta de blocos, é falta de **vocabulário de movimento**, de **camada narrativa** (nada liga o que a cena quer dizer ao movimento) e de **regras de composição verificáveis**.

---

## 1. Capacidade atual do motion@1

Fontes: [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md), [motion-schema.service.js](../../../../ui/server/services/motion-schema.service.js), runtime [prototype-bridge-motion.js](../../../../ui/public/js/modules/prototype-bridge-motion.js).

### 1.1 Modelo
- Uma **trilha por elemento** (`data-pid`); alvo duplicado é erro (`duplicate_target`, [motion-schema:165-166](../../../../ui/server/services/motion-schema.service.js)). Consequência importante: entrada + movimento contínuo + saída do mesmo elemento têm de caber em **uma** trilha; efeitos independentes exigem elementos-invólucro (wrappers) com pids próprios.
- Chaves `{t, props, ease}`, `t` estritamente crescente, até 100 chaves por trilha; `ease` vale para o segmento que termina na chave ([prototype-bridge-motion:38](../../../../ui/public/js/modules/prototype-bridge-motion.js)).
- Teto: 200 trilhas, 60 s, 64 KB de arquivo ([motion-schema:9-13](../../../../ui/server/services/motion-schema.service.js), [compile:14,91-94](../../../../ui/server/services/video-scenes-compile.service.js)). O compilador mede os bytes **com indentação**; o vídeo de teste já usa 29 KB com 60 trilhas, então o **limite de bytes (cerca de 130 trilhas do mesmo tamanho) estoura antes das 200 trilhas**.
- Runtime: uma Web Animation pausada por trilha, `currentTime` controlado por `seek(ms)`; determinístico, sem relógio. A exportação busca quadro a quadro e tira screenshot ([motion-export-capture.service.js:41-42](../../../../ui/server/services/motion-export-capture.service.js)).

### 1.2 Tabela de primitivas

| Primitiva | Situação | Detalhe exato |
|---|---|---|
| Propriedades animáveis | Implementado e comprovado | Lista fechada: `opacity, transform, color, background-color, filter, clip-path, stroke-dashoffset, width, height, border-radius` ([motion-schema:14-17](../../../../ui/server/services/motion-schema.service.js)). `transform` aceita qualquer lista de funções CSS (translate, scale, rotate, skew, perspective), então rotação, 3D e escala já cabem. `filter` aceita `blur()`, `brightness()`, `drop-shadow()`; `url()` é bloqueado ([motion-schema:22](../../../../ui/server/services/motion-schema.service.js)), logo sem filtros SVG. |
| Propriedades ausentes | Recomendação nova | `letter-spacing`, `font-size`, `text-shadow`, `box-shadow`, `mask-image`/`mask-position`, `background-position`, `visibility`, `left/top` (substituíveis por transform), variáveis CSS, `d` de path (morph), `offset-distance` (caminho). Prioridade: `letter-spacing`, `text-shadow`, `mask-position`, `background-position` (as três primeiras destravam tipografia cinética e revelações). |
| Keyframes | Implementado e comprovado | Multichave por trilha, propriedades ausentes herdam do valor anterior (carry) e são preenchidas para trás ([bridge:25-46](../../../../ui/public/js/modules/prototype-bridge-motion.js)). |
| Easing | Parcialmente implementado | Aceitos: `linear, ease, ease-in, ease-out, ease-in-out, step-start, step-end` e `cubic-bezier(x1,y1,x2,y2)` com **x** em [0,1] ([motion-schema:18,31-40](../../../../ui/server/services/motion-schema.service.js)). y livre, portanto **overshoot é possível** (por exemplo `cubic-bezier(0.34, 1.56, 0.64, 1)`), mas nenhum bloco usa. Faltam `steps(n)` e `linear(...)` (CSS linear easing, suportado no Chrome usado pela exportação), que permitiria mola e quique com uma chave só. |
| Spring / elástico | Recomendação nova | Não existe. Duas rotas: (a) amostrar a física da mola em 8 a 14 chaves no compilador (sem mudar o schema, custo em bytes); (b) aceitar `linear(...)` em `ease` (mudança de uma linha em `isValidEase`) e guardar a curva em tabela. |
| Stagger | Parcialmente implementado | Não é primitiva do formato. Existe só como cálculo dentro de blocos: palavras em [kinetic-caption:45-50](../../../../ui/server/services/video-blocks/kinetic-caption.js), tags com 160 ms em [prompt-typewriter:61](../../../../ui/server/services/video-blocks/prompt-typewriter.js). Cada elemento escalonado custa uma trilha. |
| Enter / hold / exit | Parcialmente implementado | Só **enter** existe nos blocos. Não há exit nem hold ativo; a cena inteira some por corte seco com `step-end` ([compile:23-29](../../../../ui/server/services/video-scenes-compile.service.js)), custando uma trilha de visibilidade por cena. |
| Transições entre cenas | Parcialmente implementado | Só `cut` ([schema:24](../../../../ui/server/services/video-scenes-schema.service.js)); cenas nunca se sobrepõem. Planejado em [30.11](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.11-transicoes-de-camera.md) (whip-pan, scroll, punch-zoom). |
| Câmera / zoom | Recomendação nova | Viável hoje: um wrapper "câmera" com `transform: scale/translate` em volta da cena, 1 trilha. Não existe em nenhum bloco nem no schema de cenas. |
| Paralaxe / profundidade | Recomendação nova | Viável com camadas (wrappers) em velocidades diferentes, 1 trilha de 2 chaves por camada, mais `filter: blur` para profundidade de campo. Não existe. |
| Camadas / grupos | Parcialmente implementado | O DOM permite aninhar; o motion@1 não tem grupo, pai nem herança de tempo. Cada nível precisa de pid próprio. O compilador monta só uma camada por cena (`sc<i>`) e os blocos soltos dentro. |
| Máscaras / revelações | Parcialmente implementado | `clip-path: inset()` já faz revelação (cta-comment, [cta-comment:206-209](../../../../ui/server/services/video-blocks/cta-comment.js)); `circle()`/`polygon()` cabem (polígonos com o mesmo número de vértices). Sem `mask-image`. |
| Tipografia animada | Parcialmente implementado | Por palavra (entrada com subida de 18 px), digitação por `width` em `ch` com `step-end` ([prompt-typewriter:49-52](../../../../ui/server/services/video-blocks/prompt-typewriter.js)). Não há por letra/linha, tracking, peso variável, destaque que se desenha, nem "palavra que sofre a ação". |
| Infográficos | Planejado | `counter`, `bars`, `week-strip`, `figure-scene`, `cross-out`, `laser-checklist` em [30.10](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.10-blocos-animados-lote-2.md). `stroke-dashoffset` já permite desenhar linhas e gráficos em SVG, sem bloco que o use. |
| Elementos de interface | Parcialmente implementado | `chip`, `prompt-typewriter` e `cta-comment` (lote 1). Faltam toggle, terminal, cursor, carimbo ([estudo](../../../../projects/harness-leca/context/ep30-visual-references.md), blocos 4, 6, 12). |
| Sincronia com áudio | Implementado, não validado | `wordTimes` por palavra a partir da voz local ([kinetic-caption:21-28](../../../../ui/server/services/video-blocks/kinetic-caption.js), [timing.service](../../../../ui/server/services/video-scenes-timing.service.js)); `sfx[]` é guardado mas não tocado ([ADR-023](../../../harness-evolution/03-decisions/ADR-023-video-from-scenes.md), decisão 6). Só a legenda sincroniza; nenhum outro movimento reage à fala ou à batida. |
| Determinismo e recompilação | Implementado e comprovado | Blocos puros, mesmo documento gera os mesmos bytes ([compile:1-6](../../../../ui/server/services/video-scenes-compile.service.js)). |
| Validação de conteúdo de valor | Implementado e comprovado | Valores sem `<>{};\`, `url(`, `@import` ([motion-schema:22](../../../../ui/server/services/motion-schema.service.js)). Qualquer acréscimo de propriedade precisa manter essa regra. |

Resumo da seção: o formato **já suporta** rotação, escala, blur, clip-path, overshoot e 100 chaves por trilha; o que falta é (1) um conjunto de receitas que use isso, (2) camadas/wrappers gerados pelo compilador, (3) umas poucas propriedades e a `linear()`, e (4) mais folga de trilhas e bytes.

---

## 2. Cinco famílias

Referências: A = explicador em 3 passos (terracota, creme, carvão, serifa grande, chip mono); E = manifesto em fundo preto com bonecos de palito e um dourado ([estudo](../../../../projects/harness-leca/context/ep30-visual-references.md)). Complexidade: P (até 2 dias), M (3 a 6), G (mais de 6). "Orçamento" = trilhas por cena, hoje com cerca de 7,5 de média (60 trilhas em 8 cenas).

### 2.1 Tipografia cinética (Kinetic Typography)
- **Aplicações:** título de abertura que entra por palavra; palavra-chave que muda de cor e escala quando falada (A, bloco 2); palavra que executa a ação ("riscar", "digitar", "explodir"; Gemini bloco 16); número grande "01" com rótulo (A, bloco 1); contraste "ANTES" serifa itálica vs palavra única em tela cheia (bloco 19).
- **Requisitos técnicos:** animação por palavra e por letra; tracking e peso animados; ênfase por escala com overshoot; destaque que se desenha (sublinhado `clip-path`/`width`); alinhamento com `wordTimes`; pelo menos 3 receitas de entrada (subida, máscara de linha, pop) e saída.
- **Já cobre:** palavra a palavra, `accentWords`, sincronia de tempo ([kinetic-caption.js](../../../../ui/server/services/video-blocks/kinetic-caption.js)).
- **Falta:** receitas `line-mask-up` (clip-path em invólucro), `pop-overshoot` (bezier com y>1), `scale-emphasis` na palavra falada (3 chaves: normal, 1,12, normal), `underline-draw`, divisão por letra, tracking; propriedades `letter-spacing` e `text-shadow`.
- **Complexidade:** M. **Orçamento:** 1 trilha por unidade animada: palavra (4 a 8), mais 1 de destaque; para letras, usar só em títulos curtos (máximo 12 letras) para não passar de 15 trilhas. Mitigação: animar a **linha** e não a palavra quando a cena não é sincronizada com voz (1 trilha em vez de n).

### 2.2 Movimento espacial (Motion Espacial)
- **Aplicações:** deslize horizontal com borrão entre cenas (E, 19 de 20 trocas); punch-zoom em palavra-chave (B); rolagem vertical dentro de janela (C); paralaxe suave do fundo texturizado de A (blobs com linha); respiração de câmera (1,00 a 1,04 em toda a cena) para evitar quadro estático.
- **Requisitos técnicos:** câmera por cena (wrapper); camadas de fundo com velocidades diferentes; transições com sobreposição das duas cenas; `filter: blur()` em transição; deslocamento mínimo de 8% da largura para ler como movimento.
- **Já cobre:** `transform` e `filter` na whitelist; visibilidade por cena.
- **Falta:** cenas com janela de sobreposição (hoje `opacity` 0/1 em `t-1`/`t`, [compile:23-29](../../../../ui/server/services/video-scenes-compile.service.js)); campo `transition_in` com valores novos ([30.11](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.11-transicoes-de-camera.md) cobre três); wrapper de câmera e camadas de paralaxe gerados pelo compilador; bloco de fundo (textura, blobs SVG, barras de cidade).
- **Complexidade:** G (a sobreposição muda o compilador e a regra "duração da transição conta dentro da cena nova"). **Orçamento:** transição = 2 a 3 trilhas por troca (saída, entrada, blur); câmera de cena = 1; paralaxe de 3 camadas = 3 por cena. Em 20 cenas isso soma 60 a 120 trilhas só de movimento espacial.

### 2.3 Infográficos animados
- **Aplicações:** barra que cresce e uma destacada em acento (A, bloco 7); contador "365 horas por ano" (E, bloco 9); tira da semana preenchida com carimbo girado (A, bloco 6); medidores de fome vs talento (E, bloco 10); checklist com feixe de laser (B/C).
- **Requisitos técnicos:** valores numéricos com unidade; animação de largura/altura; contador sem script (pilha de dígitos com `transform`); SVG com `stroke-dashoffset` para linhas e anéis; paleta de dados vinda do perfil (1 cor de acento).
- **Já cobre:** `width`, `height`, `stroke-dashoffset`, `clip-path` na whitelist.
- **Falta:** blocos `counter`, `bars`, `week-strip`, `cross-out`, `laser-checklist`, `figure-scene` (todos em [30.10](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.10-blocos-animados-lote-2.md), **Planejado**); uma biblioteca fechada de ícones (FontAwesome inline, regra do projeto); receita `count-up` com easing `ease-out` e dígitos tabulares.
- **Complexidade:** M por bloco, G no conjunto. **Orçamento:** `bars` = 1 trilha por barra (3 a 5); `week-strip` = 7 cartões + carimbo = 8; `counter` = 1 por dígito (3 a 4). Um slide de 7 itens custa mais que o orçamento de uma cena inteira hoje (7,5). Mitigação: preencher a tira com **uma** trilha de `clip-path` sobre uma faixa já colorida, e animar o **grupo** (1 trilha de `width` para uma barra de progresso) em vez de cada item, reservando trilhas por item só ao elemento destacado.

### 2.4 Interface animada
- **Aplicações:** chip de skill entrando pelo topo (A, bloco 3); cartão com interruptor que vira e pílulas de plataforma (A, bloco 4); caixa de prompt com digitação e etiquetas (A, bloco 5); janela de terminal com lista que cresce (C, bloco 12); CTA como caixa de comentário (A, bloco 13); cursor que clica (C, B).
- **Requisitos técnicos:** componentes parametrizados (cartão, pílula, interruptor, janela, cursor); estados (repouso, destaque, concluído); cursor com caminho (2 a 3 chaves de translate); toque (escala 0,96 e retorno); textos mono com tamanho mínimo de legibilidade (seção 4).
- **Já cobre:** `chip`, `prompt-typewriter`, `cta-comment` ([blocks](../../../../ui/server/services/video-blocks/index.js)); **Implementado e comprovado** como compilação e vídeo gerado, **não validado** esteticamente (tamanhos pequenos nos quadros).
- **Falta:** `toggle-card`, `terminal-card`, `cursor`, `stamp` (blocos 4, 6, 12 do estudo); corrigir escala de texto dos três blocos existentes.
- **Complexidade:** M. **Orçamento:** `prompt-typewriter` já gasta 5 a 11 trilhas por cena (1 por linha de texto digitado, 1 por etiqueta, 1 do cartão; ver a cena 4 com 11 trilhas no vídeo de teste). Digitação por linha com `step-end` e até 37 chaves por trilha é o item mais caro em bytes ([prompt-typewriter:50-52](../../../../ui/server/services/video-blocks/prompt-typewriter.js)); reduzir para chaves por **palavra** (cerca de 6 chaves por linha) mantém o efeito de máquina de escrever com um quarto dos bytes.

### 2.5 Direção de arte e composição
- **Aplicações:** fundo texturizado (blobs desfocados com linha, barras de cidade) em vez de cor lisa (A, E); alternância de fundo como marcador de seção (A); um acento por vídeo; hierarquia (título grande + rótulo pequeno); flash de fundo para marcar batida (bloco 15).
- **Requisitos técnicos:** perfil de estilo ampliado (tipos de fundo, camadas de decoração, escala tipográfica com níveis nomeados, margem por plataforma, ritmo padrão); layout por grade e zonas; regras de lint (seção 4).
- **Já cobre:** perfil `editorial` com 3 fundos, 3 fontes, `textScale` e `safeArea`, e contraste mínimo 4,5 / 3 validado ([profiles:13-14,42-63](../../../../ui/server/services/video-style-profiles.service.js)); alternância de fundo no vídeo de teste. **Implementado e comprovado** para cor e contraste.
- **Falta:** textura/decoração como bloco de fundo; níveis de texto nomeados (`hero, title, body, label`) com piso em px; zona segura por plataforma; "um foco por cena"; **perfis** além de `editorial` (a [30.13](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.13-perfil-de-estilo-por-referencias.md) é P3).
- **Complexidade:** M (perfil e layout) + G (lint completo no DOM). **Orçamento:** fundo decorativo = 1 a 3 trilhas por cena (deriva lenta de 2 chaves), ou 0 se for estático (decoração sem trilha também resolve "tela vazia").

### 2.6 Resumo de impacto no orçamento

| Família | Trilhas por cena (típico) | Principal risco |
|---|---|---|
| Tipografia cinética | 4 a 10 | Uma trilha por palavra/letra; limite de bytes |
| Motion espacial | 3 a 6 | Sobreposição de cenas muda o compilador |
| Infográficos | 4 a 12 | Cada barra, dígito ou cartão é uma trilha |
| Interface animada | 3 a 11 | Digitação por caractere gera 30+ chaves |
| Direção de arte | 0 a 3 | Pouco custo; muito ganho visual por trilha |

Em 20 cenas (padrão das referências) o teto de 200 trilhas dá 10 por cena e os 64 KB cerca de 6,5 trilhas médias por cena (com a indentação atual). Ver riscos na seção 6.

---

## 3. Questão central: como o agente escolhe movimento adequado

Hoje o agente escreve uma lista de blocos; cada bloco tem a sua animação **embutida** e o agente não tem como saber qual movimento significa o quê ([schema:23](../../../../ui/server/services/video-scenes-schema.service.js), [blocks/index.js:9-15](../../../../ui/server/services/video-blocks/index.js)). A escolha é por tipo de bloco, não por intenção. Isso gera movimento "aleatório" (sempre o mesmo, na prática). **Recomendação nova**: separar **o que a cena quer dizer** (intenção) de **como se move** (receita), e deixar o compilador expandir.

### 3.1 Vocabulário fechado de intenções narrativas (por batida)

| Intenção | Quando o agente usa | Movimento primário (uma coisa só) | Secundários | Blocos naturais |
|---|---|---|---|---|
| `hook` | Primeira cena, promessa em até 6 palavras | `pop-overshoot` do título inteiro + `scale-emphasis` na palavra-chave | tag/rótulo em escalonamento | kinetic-title, step-number |
| `reveal` | Revelar um dado ou conceito novo | `mask-up` (revelação por linha) | fundo desloca 2% | kinetic-title, chip |
| `enumerate` | Passos 01..n ou lista de até 4 itens | número entra; itens `stagger-up` (90 ms) | marcador de progresso | step-number, list, terminal |
| `contrast` | Antes/depois, certo/errado | corte com flash de fundo + `swap-scale` | palavra riscada ou invertida | word-card, cross-out |
| `quantify` | Um número é o assunto | `count-up` (ease-out, 1,2 a 2 s) | unidade e rótulo entram após o fim | counter, bars |
| `emphasize` | Realçar uma palavra já na tela | `scale-emphasis` e troca de cor na palavra falada | respiração de câmera | kinetic-title |
| `transition-section` | Mudança de assunto | `whip-pan` ou `flash-cut` com troca de fundo | número da seção | step-number |
| `demo` | Mostrar a interface funcionando | cursor percorre e clica; cartão responde | digitação | prompt, toggle-card |
| `cta` | Última cena, uma ação | pílula pop, o campo "digita" a palavra | recompensa 300 ms depois | cta-comment |

Regras de uso: exatamente uma intenção por cena; o validador rejeita nome fora da lista com o caminho do campo (padrão já usado para blocos). O roteiro aprovado ([30.05](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.05-roteiro-para-cenas-pelo-agente.md)) passa a trazer a intenção por linha: o agente decide intenção ao escrever o roteiro, que a pessoa aprova, e **não** ao escolher keyframes.

### 3.2 Receitas (presets com parâmetros)

Uma receita é uma função pura `(alvos, ctx, params) -> trilhas`, no mesmo contrato dos blocos. Catálogo inicial (14): `fade-up`, `pop-overshoot`, `mask-up`, `mask-side`, `stagger-up`, `scale-emphasis`, `count-up`, `draw-line`, `type-words`, `cursor-click`, `camera-drift`, `parallax-bg`, `flash-cut`, `whip-pan-out`. Parâmetros com padrão e limite (`delay`, `dur`, `distance`, `stagger`, `ease`), todos números validados; o agente quase nunca os toca.

| Receita | Expande para | Trilhas |
|---|---|---|
| `fade-up` | opacity 0 a 1, translateY 24 px a 0, 400 ms `ease-out` | 1 por alvo |
| `pop-overshoot` | scale 0,6 a 1, `cubic-bezier(0.34, 1.56, 0.64, 1)`, 450 ms | 1 por alvo |
| `mask-up` | invólucro com `clip-path: inset(0 0 100% 0)` a `inset(0)` e texto interno `translateY(100%)` a 0 | 2 por linha |
| `stagger-up` | n alvos, `fade-up` com atraso `i * 90 ms`, teto de 400 ms de espalhamento | n |
| `scale-emphasis` | 1 a 1,12 a 1 em 360 ms no instante da palavra | 1 |
| `camera-drift` | invólucro da cena com scale 1 a 1,04 durante toda a cena | 1 por cena |
| `flash-cut` | 120 ms de cor de acento por cima, depois corte | 1 |

### 3.3 Gramática de movimento (regras que o compilador impõe)

1. **Um movimento primário por cena.** Exatamente um elemento tem `role: "focal"` e a receita mais forte (maior deslocamento ou escala). O resto é secundário, com amplitude de no máximo metade.
2. **Secundários escalonados**, nunca simultâneos: início de cada secundário = início do primário + 90 a 150 ms por posição (teto de 600 ms de espalhamento).
3. **Ritmo por duração da cena:** até 2 s: só primário, sem secundário; 2 a 4 s: primário + até 3 secundários, entrada completa em até 35% da cena; 4 a 6 s: acrescenta um movimento de mantença (`camera-drift` ou destaque) para não ficar parado; acima de 6 s o validador avisa para dividir a cena (referências: 2 a 6 s, [estudo](../../../../projects/harness-leca/context/ep30-visual-references.md)).
4. **Fase de mantença (hold):** a partir do fim das entradas até o início da saída, o foco tem movimento mínimo contínuo (respiração de 1 a 3%) ou a cena é curta. Nada fica imóvel por mais de 1,5 s sem justificativa.
5. **Saída antes da próxima entrada:** a saída (120 a 200 ms: fade ou deslizamento curto) termina antes de a próxima cena começar; com `cut` a saída é omitida e o corte é o evento.
6. **Easing consistente:** entradas `ease-out`/overshoot, saídas `ease-in`; no máximo 3 curvas por vídeo (guardadas no perfil), para que o conjunto tenha "personalidade".
7. **Sem adivinhação de tempo:** os instantes vêm da voz (`wordTimes`) quando existem; senão, de uma grade de 30 fps arredondada para 1/30 s.

### 3.4 Compilador de receitas

Posição na cadeia: `video-scenes@2` (intenção + receita) → **expansor de receitas** (novo, puro) → blocos/DOM → trilhas motion@1 → validador existente. O expansor ocupa o lugar do que hoje está dentro de cada bloco: o bloco devolve HTML com pids e **a lista de alvos por papel** (`focal`, `secondary[]`, `background`); a receita devolve as trilhas. Benefícios: o JSON do agente fica pequeno (4 a 8 linhas por cena), a variação vem de combinar receitas, o ritmo é imposto por código, o orçamento de trilhas é contado antes de expandir (erro com o nome da cena, como já faz [compile:80-85](../../../../ui/server/services/video-scenes-compile.service.js)).

### 3.5 Exemplo

Cena escrita pelo agente (cerca de 330 bytes):

```json
{ "id": "passos", "dur": 4200, "background": "bg-b", "intent": "enumerate",
  "blocks": [
    { "type": "step-number", "role": "focal", "props": { "number": "03" } },
    { "type": "list", "role": "secondary", "props": { "items": ["blocos", "cenas", "corte seco"] } }
  ],
  "motion": { "primary": "pop-overshoot", "secondary": "stagger-up" } }
```

O compilador resolve os padrões da intenção (`enumerate`), valida a regra (um foco, 3 secundários, 4200 ms permite) e expande para:

```json
[ { "target": "s2b0-num", "keys": [
    { "t": 8400, "props": { "opacity": 0, "transform": "scale(0.6)" } },
    { "t": 8850, "props": { "opacity": 1, "transform": "scale(1)" }, "ease": "cubic-bezier(0.34, 1.56, 0.64, 1)" },
    { "t": 12400, "props": { "transform": "scale(1.04)" }, "ease": "linear" } ] },
  { "target": "s2b1-i0", "keys": [
    { "t": 8700, "props": { "opacity": 0, "transform": "translateY(24px)" } },
    { "t": 9100, "props": { "opacity": 1, "transform": "translateY(0px)" }, "ease": "ease-out" } ] },
  { "target": "s2b1-i1", "keys": [ { "t": 8790, "props": { "opacity": 0, "transform": "translateY(24px)" } },
    { "t": 9190, "props": { "opacity": 1, "transform": "translateY(0px)" }, "ease": "ease-out" } ] },
  { "target": "s2b1-i2", "keys": [ { "t": 8880, "props": { "opacity": 0, "transform": "translateY(24px)" } },
    { "t": 9280, "props": { "opacity": 1, "transform": "translateY(0px)" }, "ease": "ease-out" } ] } ]
```

Quatro trilhas, 8 chaves, ritmo imposto (90 ms entre itens, mantença de escala 1,04 até o fim da cena em `t` = 12400 ms, que é o início da cena 8400 mais 4200 menos 200). O agente não escreveu um único `t`, easing ou px.

Estado: **Recomendação nova** (a `kinetic-caption` com `wordTimes` é o único precedente de parâmetro de tempo vindo de fora).

### 3.6 Anti-padrões a barrar
- Mais de um bloco com `role: "focal"` (erro).
- Mesma receita primária em 3 cenas seguidas (aviso); o compilador sugere a alternativa da mesma intenção.
- Intenção `emphasize` ou `quantify` em cena de menos de 1,5 s.
- Receita de mantença em cena de menos de 2 s.

---

## 4. Composição e direção de arte (Frente C)

### 4.1 Separar conteúdo, layout e estilo

| Camada | Quem escreve | Conteúdo | Hoje |
|---|---|---|---|
| Conteúdo | Agente | Texto, número, lista, intenção, papel (`focal`, `secondary`) | Misturado ao layout: `props.slot` ([common.js:90-100](../../../../ui/server/services/video-blocks/common.js)) |
| Layout | Compilador (motor de layout) | Posição por grade e zona, tamanho de caixa, quebra de linha | 3 faixas verticais fixas ([common.js:20-24](../../../../ui/server/services/video-blocks/common.js)) |
| Estilo | Perfil (`style`) | Cores, fontes, níveis de texto, margens, ritmo, curvas | Parcial: cores, fontes, `textScale`, `safeArea` ([editorial.json](../../../../ui/server/services/video-style-presets/editorial.json)) |

**Parcialmente implementado**: o estilo já está separado; o layout, não.

### 4.2 Motor de layout em 1080x1920

- **Grade:** 12 colunas, margem lateral 72 px (6,7%), medianiz 24 px; linha de base de 8 px; 6 zonas verticais (Z1 a Z6) de blocos de 160 px.
- **Zona segura (9:16).** Orientação pública para Reels (fontes de terceiros que a atribuem à Meta; **não consegui abrir o documento primário da Meta, validar antes de fixar**): topo cerca de 14% (≈ 270 px), base cerca de 35% (≈ 670 px; 40% ≈ 770 px se houver aviso legal), laterais cerca de 6% (≈ 65 px). Outras fontes citam 250 px no topo e 340 a 480 px na base: **a base varia muito**, então o projeto precisa de uma decisão (seção 6). Fontes consultadas: [Socialync](https://www.socialync.io/tools/safe-zones/instagram-reels), [Hopper HQ](https://www.hopperhq.com/blog/instagram-reel-size/), [Make Tech Easier](https://maketecheasier.com/instagram-story-reel-safe-zone).
- **Proposta:** dois níveis. *Zona de texto* (obrigatória para qualquer texto): x de 72 a 1008, y de 270 a 1250 (cerca de 73% do alto). *Zona de decoração* (fundo, formas sem texto): quadro todo. A base de 1250 é o limite dos 35%; a faixa de 1250 a 1920 fica para fundo e para elementos descartáveis.
- **Estado atual:** o perfil usa `safeArea` 0,08 no topo (154 px) e 0,12 na base (230 px) ([editorial.json:15](../../../../ui/server/services/video-style-presets/editorial.json)); legendas ficam em y 1344 a 1690 ([common.js:22](../../../../ui/server/services/video-blocks/common.js)), dentro da região coberta pela interface. As regras de zona segura de legenda de vídeo gravado (top 220, bottom 1500, [check-rules:11](../../../../ui/server/services/video-check-rules.service.js)) divergem das duas.
- **Centro de interesse:** a ação principal em Z2 a Z4 (y de 430 a 1100), ligeiramente acima do centro geométrico (960), onde o olho cai primeiro; cartões e foco ficam aqui. Z5 (1100 a 1250) para o rótulo ou legenda.

### 4.3 Hierarquia tipográfica e tamanhos mínimos

Cálculo: um celular típico mostra 1080 px em cerca de 390 pt, ou seja 2,77 px por pt. Uma leitura confortável em vídeo curto exige pelo menos 16 pt (≈ 44 px); abaixo de 11 pt (≈ 30 px) o texto deixa de ser lido. O piso do vídeo de teste (21 px = 7,6 pt) está fora dessa faixa.

| Nível | Uso | Tamanho em 1080 px | pt aproximado | Hoje |
|---|---|---|---|---|
| `hero` | palavra única, número de passo | 160 a 240 px | 58 a 87 | 168 px (step-number) |
| `title` | frase de foco (1 a 6 palavras) | 88 a 120 px | 32 a 43 | 58 px (medium) |
| `body` | explicação, cartão, legenda | 56 a 64 px | 20 a 23 | 34 px (small) |
| `label` | rótulo, etiqueta, mono | **mínimo 44 px** | 16 | 17 a 25 px |
| Piso absoluto | qualquer texto visível | **40 px** (14,4 pt) | 14 | 17 px |

Regras associadas: máximo de 2 linhas para o foco e 3 para `body`; comprimento de linha de até 22 caracteres para `title` e 30 para `body`; entrelinha 1,1 a 1,2; peso mínimo 600 em fundo escuro com serifa fina; mono nunca abaixo de 44 px (a fonte mono é larga, o cartão do prompt cabe 24 caracteres por linha em 44 px na zona de 936 px, em vez dos 36 de hoje, [prompt-typewriter:83](../../../../ui/server/services/video-blocks/prompt-typewriter.js)). Isso muda os limites de texto: o texto do foco cai de 120 para cerca de 60 caracteres.

### 4.4 Foco, densidade e coerência
- **Foco:** um elemento por cena com `role: "focal"`, ocupando de 35% a 60% da largura útil (ou, para um texto, altura de linha de pelo menos `title`).
- **Máximo de elementos por cena:** 1 foco + 3 secundários + 1 decoração (5 no total); o limite de 6 blocos do [schema:16](../../../../ui/server/services/video-scenes-schema.service.js) é alto demais para a intenção "uma ideia por cena".
- **Paleta por vídeo:** 1 família de fundo + 1 acento (referência A e E). O perfil já fixa 3 fundos; acrescentar regra de que o acento é o mesmo para todo o vídeo e que cada cor de fundo é usada em pelo menos duas cenas.

### 4.5 Regras verificáveis (lint da cena compilada)

Todas devem rodar sobre a cena compilada, antes do export. As marcadas DOM podem ser medidas no Chrome sem janela, no quadro final de cada cena (o mesmo `seek` do export, [capture:41-42](../../../../ui/server/services/motion-export-capture.service.js)): `getBoundingClientRect()`, `getComputedStyle()` e `Element.getAnimations()`.

| ID | Regra | Severidade | Onde se verifica | Estado |
|---|---|---|---|---|
| L1 | Exatamente um elemento por cena com `data-role="focal"` | Erro | Documento de cenas (puro) | Recomendação nova |
| L2 | Tamanho de fonte computado em px (largura 1080) do texto visível: nunca menor que 40; `label` mínimo 44, `body` 56 | Erro | **DOM** (`getComputedStyle` de cada nó de texto, normalizado pela escala do quadro) | Recomendação nova |
| L3 | Caixa de todo texto dentro da zona de texto (x 72 a 1008, y 270 a 1250, com tolerância de 8 px) | Erro | **DOM** (`getBoundingClientRect`, no instante do fim da entrada e no fim da cena) | Recomendação nova (modelo: [checkCaptionBoxes](../../../../ui/server/services/video-check-rules.service.js)) |
| L4 | Nenhuma caixa de texto sai do quadro nem se sobrepõe a outra caixa de texto (interseção maior que 4% da menor) | Erro | **DOM** | Recomendação nova |
| L5 | No máximo 3 elementos em movimento simultâneo em qualquer instante | Aviso | **DOM** em amostras de 100 ms (`getAnimations()` com `playState` e `currentTime` dentro do segmento) ou direto nas trilhas (puro) | Recomendação nova |
| L6 | Contraste texto/fundo efetivo maior ou igual a 4,5 (3 para o `hero` e `title`) | Erro | Perfil: já validado ([profiles:42-63](../../../../ui/server/services/video-style-profiles.service.js)); **DOM** para cartões sobre fundo (cor do primeiro ancestral com fundo opaco) | Parcialmente implementado |
| L7 | Duração da cena maior ou igual a `max(1200, 400 + palavras * 330)` ms (3 palavras por segundo) se não houver voz; com voz, maior ou igual a fala mais 300 ms (já em [timing](../../../../ui/server/services/video-scenes-timing.service.js)) | Erro | Documento (puro) | Parcialmente implementado |
| L8 | Entrada completa em até 35% da cena e saída termina antes do fim (`minDuration`) | Aviso | Compilador: já calcula `fits` ([compile:63](../../../../ui/server/services/video-scenes-compile.service.js)) | Implementado e comprovado (aviso) |
| L9 | Nada parado por mais de 1,5 s sem movimento de mantença | Aviso | Trilhas (puro) | Recomendação nova |
| L10 | Número de textos por cena: máximo de 3 caixas de texto; 40 caracteres por caixa de `title` | Aviso | Documento | Recomendação nova |
| L11 | Cobertura: a área ocupada pelos elementos (união das caixas) entre 20% e 65% do quadro; abaixo disso, a cena precisa de elemento de fundo | Aviso | **DOM** | Recomendação nova (ataca "cena vazia") |
| L12 | Uma única família de acento por vídeo; no máximo 3 curvas de easing diferentes; receita primária não repete 3 vezes seguidas | Aviso | Documento e trilhas (puro) | Recomendação nova |
| L13 | Orçamento: trilhas e bytes dentro do limite, com a cena que estoura nomeada | Erro | Compilador | Implementado e comprovado ([compile:80-94](../../../../ui/server/services/video-scenes-compile.service.js)) |

**Verificáveis no DOM compilado via navegador sem janela:** L2, L3, L4, L5 (opcionalmente), L6 (cartões) e L11. As demais não precisam de navegador. O custo é de um carregamento da página e de `n` consultas (uma por cena), na ordem de segundos; o export atual já abre o navegador ([ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md), decisão 5), então o lint pode usar a mesma sessão antes de gerar os quadros e **falhar rápido** (o export de 35 s levou cerca de 141 s, [README](../primeiro-video/README.md)).

Texto que não aparece em nenhum quadro (invólucros com `opacity` 0) deve ser medido só nos instantes em que está visível: o lint usa o `t` de fim da entrada do elemento, que o compilador já conhece (`needs`, [compile:49,73](../../../../ui/server/services/video-scenes-compile.service.js)).

---

## 5. Pergunta do renderizador

Hoje: DOM/CSS + motion@1 + Web Animations API + captura por screenshot no Chrome sem janela + muxer em WebCodecs ([ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md)). Medido: 1050 quadros em 141 s a 1080x1920 e 30 fps; 300 quadros de 1080p em cerca de 46 s.

| Critério | CSS/DOM + motion@1 (atual) | Remotion | Motion Canvas | Lottie | Canvas/WebGL próprio |
|---|---|---|---|---|---|
| Qualidade visual | Alta para texto, camadas, blur, clip; tipografia nativa do navegador | Igual (também DOM/React, captura por Chrome) | Boa para vetor e diagrama; texto menos rico que DOM | Alta para ilustração criada em After Effects; texto fraco | Máxima flexibilidade, trabalho alto |
| Desempenho de exportação | Lento (screenshot por quadro), já medido e aceito | Mais rápido com renderização paralela e codecs próprios | Usa o navegador e ffmpeg; semelhante | Rápido de reproduzir, exportação precisa de outro caminho | Rápido, sem captura de DOM |
| Manutenção | Baixa: sem dependência de animação; formato próprio e validado | Média: React, empacotador, CLI e atualização frequente | Média: editor próprio, geradores TS, comunidade menor | Alta: dependência de ferramenta de autoria e de runtime | Alta: tudo é código nosso |
| Licença | Nenhuma terceira parte de animação; mediabunny MPL-2.0 e gifenc MIT (já no [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md)) | **Licença própria, não é código aberto padrão: grátis para até 3 funcionários em empresa com fins lucrativos; a partir de 4, é preciso Licença de Empresa paga** (cobrança por uso, citada em US$ 100 por mês de mínimo para automações; confirmar na página oficial) | MIT | MIT (lottie-web) | Depende da biblioteca |
| Encaixe com o que existe | Total: player, histórico, painel de linha do tempo, ferramentas do agente e exportação já são desse formato | Substitui player, exportação e formato; o agente passaria a escrever React (código livre), contra o [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md) ("agentes editam dados, não código") | Segundo ecossistema, sem integração com o Atelier | Exigiria exportador Lottie, **fora de escopo** no ADR-018 (decisão 6) | Segundo player e exportador, perde histórico |

Fontes para a licença: [remotion.dev/docs/license](https://remotion.dev/docs/license) e [página de preços](https://www.remotion.dev/docs/license/pricing). A organização desta pessoa tem mais de 3 funcionários, então Remotion implica **custo recorrente e aprovação jurídica**, além do impacto no formato.

**Recomendação: manter CSS/DOM + motion@1 + captura no navegador sem janela.** O que falta (seção 1.2) é **vocabulário**, não motor. Passos de custo baixo que ampliam o teto sem trocar o motor:
1. Aceitar `linear(...)` e `steps(n)` em `ease` (mola e quique com uma chave).
2. Acrescentar `letter-spacing`, `text-shadow`, `mask-position`, `background-position` à whitelist, mantendo o filtro de valor ([motion-schema:22](../../../../ui/server/services/motion-schema.service.js)).
3. Elevar o teto de trilhas (ou aceitar JSON sem indentação no cálculo dos 64 KB) por emenda ao ADR-018: o compilador de receitas faz o uso real caber.
4. Paralelizar a captura em várias páginas do mesmo Chrome, se o tempo de 141 s incomodar (ganho de 2 a 4 vezes, sem trocar de biblioteca).
5. **Lottie e Motion Canvas só como referência ou fonte de ativos pontuais**: um arquivo Lottie de ilustração pode virar um bloco `lottie-asset` no futuro se houver demanda; Motion Canvas serve como estudo de gramática (geradores e sincronia), não como dependência. Reavaliar Remotion apenas se o motor atual não alcançar o resultado depois da seção 3 pronta **e** se houver decisão de licença.

GSAP continua como alternativa já descartada no [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md) (agentes escreveriam código imperativo); o argumento de licença mudou nos últimos anos, mas o de código imperativo permanece.

---

## 6. Riscos e decisões para a pessoa

### 6.1 Decisões (pedem resposta da pessoa)

| # | Decisão | Opções | Recomendação |
|---|---|---|---|
| D1 | Zona segura inferior | 20%, 25%, 35% ou 40% do quadro | 35% (y até 1250); validar no guia oficial da Meta e do TikTok antes de fixar, porque as fontes divergem |
| D2 | Piso de texto | 30, 40 ou 44 px | 40 px absoluto, 44 px para rótulo, 56 px para corpo; implica texto de foco menor (cerca de 60 caracteres) |
| D3 | Teto de trilhas e bytes | Manter 200 / 64 KB, ou alterar o [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md) | Subir para 400 trilhas e 128 KB, ou medir bytes sem indentação. Sem isso a gramática de movimento não cabe em 20 cenas |
| D4 | Formato `video-scenes@2` com `intent`, `role` e `motion` | Estender a `@1` de forma retrocompatível ou criar `@2` | Estender `@1` com campos opcionais (documentos antigos seguem válidos); `@2` só se o contrato quebrar |
| D5 | Renderizador | Manter motor atual ou adotar Remotion | Manter; Remotion só com licença paga e nova decisão de arquitetura |
| D6 | Quem aprova a direção de arte | Pessoa aprova um perfil por vídeo antes do render | Sim; [30.13](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.13-perfil-de-estilo-por-referencias.md) trata do caminho por referências |
| D7 | Texto do primeiro vídeo | Refazer o vídeo com as regras novas como teste de aceite | Sim; usar o mesmo roteiro ([first-video.js](../../../../tests/helpers/first-video.js)) para comparar antes e depois |

### 6.2 Riscos

| Risco | Impacto | Mitigação |
|---|---|---|
| Orçamento de trilhas e bytes estoura com as receitas mais ricas | Compilação falha em vídeos longos | Receitas por **linha** em vez de por palavra quando não há voz; digitação por palavra; decisão D3; mostrar a conta por cena (já há mensagem de erro com a contagem) |
| Texto maior reduz o conteúdo por cena | Roteiros mais curtos, mais cenas | Intenção "uma ideia por cena" (já é o padrão das referências); o agente passa a dividir cenas |
| Lint no DOM aumenta o tempo de exportação | Espera maior | Rodar o lint antes dos quadros (falha rápida), só uma vez por cena, no quadro final |
| Receitas parecem repetitivas se o catálogo for pequeno | Volta o problema "repetitivo" | Catálogo de 14 receitas, 2 a 3 por intenção, e a regra L12 contra repetição |
| Zona segura mal calibrada | Texto coberto no Reels ou no TikTok | Zona por **plataforma** em `style.safeArea.<plataforma>` e alvo único por vídeo; validar com uma captura real da interface |
| Conflito de pids no motion@1 (um alvo, uma trilha) | Entrada, mantença e saída não cabem em uma trilha sem invólucros | O compilador gera invólucros (`-cam`, `-in`) e conta as trilhas extras |
| Aprovação estética continua manual (CP-29) | Nenhum lint substitui assistir ao vídeo | Manter a conferência humana final; o lint só barra erros objetivos |
| Quatro "famílias" de movimento sem teste de percepção | Parecem melhor no papel | Medir com 3 a 5 pessoas: o foco foi lido? o texto foi lido sem pausar? |
| Evidência visual limitada | Os 8 quadros são estáticos (fim de cada cena): **o movimento em si não foi observado nesta análise** | Pedir à pessoa o veredito do MP4 ([README](../primeiro-video/README.md), pendência CP-29) e usar [primeiro-video.mp4](../primeiro-video/primeiro-video.mp4) como linha de base |

### 6.3 Ordem sugerida (histórias novas, sem criar arquivos agora)
1. Perfil: níveis de texto com piso em px, zona segura e acento único (M), mais lint L1 a L4, L7, L10 (puro e DOM).
2. Compilador de receitas e intenções, mais 8 receitas (G).
3. Extensões do motion@1 (`linear()`, props de texto, teto de trilhas) por emenda ao ADR-018 (P).
4. Fundo e camada de decoração, câmera e transições [30.11](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.11-transicoes-de-camera.md) (G).
5. Lote 2 de blocos [30.10](../../../harness-evolution/02-epics/EP-30-criacao-de-videos-do-zero/30.10-blocos-animados-lote-2.md) já sobre receitas, não sobre animação embutida (G).
6. Refazer o primeiro vídeo como teste de aceite (P).

Observação sobre o que **não** foi verificado: a licença da Remotion e as zonas seguras vêm de pesquisa pública, não de documento primário aberto por mim; os valores em px de legibilidade são cálculo próprio (1080 px em 390 pt) e devem ser conferidos num celular real.
