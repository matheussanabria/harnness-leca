# Harness Motion 2.0: auditoria do que existe

Data: 2026-12-03. Branch `feat/ep-30-01-contrato-cenas` (histórias 30.05 a 30.08 ainda não commitadas, lidas como código real). Material de planejamento: nada foi alterado no código.

Método: cada afirmação abaixo aponta para arquivo e linha. Rodei `node --test tests/video-scenes-compile.test.js tests/video-blocks.test.js` (18 testes, 18 passam). Li os 8 quadros do primeiro vídeo como imagem. **Não consigo ouvir áudio**: tudo sobre a voz vem do código, dos JSON de tempo e dos relatos; a qualidade percebida da voz e da mistura ficou sem verificação minha.

Convenção dos status (usados exatamente nestes rótulos): Implementado e comprovado, Implementado, não validado, Parcialmente implementado, Planejado, Recomendação nova.

---

## 1. Mapa da arquitetura atual

```mermaid
flowchart TD
  A[Pedido da pessoa no chat do Atelier] --> B[Agente propõe roteiro<br/>video_scenes_propose]
  B --> C[(data/video-script.json<br/>state awaiting_approval + hash)]
  C --> D{Pessoa responde<br/>aprovo / ok / sim}
  D -->|approveFromReply no loop| E[(script approved)]
  E --> F[Agente grava cenas<br/>video_scenes_write]
  F --> G[approvalProblem: só confere ids e ordem]
  G --> H[validateScenes video-scenes@1]
  H --> I[compileScenes + blocos]
  I --> J[(screens/video.html<br/>video.motion.json motion@1<br/>data/video-scenes.json)]
  J --> K[Runtime WAAPI no iframe<br/>prototype-bridge-motion.js]
  K --> L[Player + painel de keyframes do Atelier]
  K --> M[Export: Chrome headless, 1 PNG por quadro]
  M --> N[Encoder WebCodecs + mediabunny, só vídeo]
  N --> O[(MP4 mudo)]
  P[Legenda kinetic-caption] --> Q[Voz SAPI Maria, Windows]
  Q --> R[Whisper local small]
  R --> S[alignWords + snap no áudio]
  S --> T[wordTimes + dur da cena]
  T -.não ligado a ferramenta, rota ou UI.-> F
  Q --> U[(audio/voice/hash.wav + hash.json)]
```

Fluxo em texto e âncoras principais:

| Etapa | Onde | Observação |
|---|---|---|
| Ferramentas do agente | [video-scenes-tools.service.js:73-106](../../../../ui/server/services/video-scenes-tools.service.js#L73) | `propose`, `write`, `patch`; nenhuma ferramenta de aprovar |
| Roteiro e aprovação | [video-script.service.js:37-119](../../../../ui/server/services/video-script.service.js#L37) | detalhe na seção 6 |
| Aprovação pelo chat | [atelier-agent-loop.service.js:55](../../../../ui/server/services/atelier-agent-loop.service.js#L55) | roda a cada mensagem da pessoa |
| Contrato | [video-scenes-schema.service.js:9-24](../../../../ui/server/services/video-scenes-schema.service.js#L9) | 40 cenas, 1 a 10 s, 60 s total, 6 blocos, 20 cues de sfx |
| Compilador | [video-scenes-compile.service.js:36-98](../../../../ui/server/services/video-scenes-compile.service.js#L36) | puro e determinístico; uma tela HTML + motion@1 |
| Armazenamento | [video-scenes-store.service.js:66-88](../../../../ui/server/services/video-scenes-store.service.js#L66) | grava fonte, tela e timeline juntos; **sobrescreve** o motion a cada save (L85-86) |
| Formato motion@1 | [motion-schema.service.js:8-18](../../../../ui/server/services/motion-schema.service.js#L8) | 60 s, 200 faixas, 100 keys por faixa, 10 props, easings fechados |
| Runtime | [prototype-bridge-motion.js:25-46,82-90](../../../../ui/public/js/modules/prototype-bridge-motion.js#L25) | uma `Animation` WAAPI pausada por faixa, `currentTime` dirigido à mão |
| Exportação | [motion-export-run.service.js:51-82](../../../../ui/server/services/motion-export-run.service.js#L51) | seek, screenshot PNG, encode, um quadro por vez |
| Encoder | [motion-export-encoder.browser.js:45-50](../../../../ui/server/services/motion-export-encoder.browser.js#L45) | só `addVideoTrack`; sem trilha de áudio |
| Voz | [video-voice.service.js:11,44-49](../../../../ui/server/services/video-voice.service.js#L11) | PowerShell + System.Speech, só `win32` |
| Alinhamento | [video-words-align.service.js:20-46](../../../../ui/server/services/video-words-align.service.js#L20) | distância de edição por ordem; lacunas interpoladas |
| Onset do áudio | [video-audio-onset.service.js:9-11,29-46](../../../../ui/server/services/video-audio-onset.service.js#L9) | janela de 10 ms, limiar 12% e 5% do pico |
| Timing das cenas | [video-scenes-timing.service.js:112-133](../../../../ui/server/services/video-scenes-timing.service.js#L112) | fala a legenda, transcreve, grava `wordTimes` e `dur` |

Caches e artefatos persistidos:

| Cache | Chave | Local | Evidência |
|---|---|---|---|
| Voz e palavras | sha256(voz, motor, texto) com 16 hex | `audio/voice/<hash>.wav` e `.json` dentro do protótipo | [video-scenes-timing.service.js:23,32,70-85](../../../../ui/server/services/video-scenes-timing.service.js#L70) |
| Fonte do vídeo | texto de `data/video-scenes.json` (rev) | pasta do protótipo | [video-scenes-store.service.js:72-73](../../../../ui/server/services/video-scenes-store.service.js#L72) |
| Roteiro | `data/video-script.json` | pasta do protótipo | [video-script.service.js:15](../../../../ui/server/services/video-script.service.js#L15) |
| Export | arquivo por job, limpeza em 24 h, timeout de 10 min | pasta de exports | [motion-export-queue.service.js:12-13](../../../../ui/server/services/motion-export-queue.service.js#L12) |
| Frames, motion compilado | não há cache de quadros; cada export recomeça do zero | | [motion-export-run.service.js:65-69](../../../../ui/server/services/motion-export-run.service.js#L65) |

Ponto de atenção do diagrama: a ligação voz -> cenas (`syncAndSave`) só é chamada pelos testes. Nenhuma ferramenta do agente, rota ou botão a dispara (`grep` por `syncAndSave` em `ui` e `tools` só acha a definição).

---

## 2. Inventário de recursos

Quadro geral lido do código e do primeiro vídeo (60 faixas, 35 s, 8 cenas; props usadas: `opacity`, `transform`, `width`, `clip-path`; easings usados: `step-end` x60, `ease-out` x43, um `cubic-bezier(0.2, 0.9, 0.3, 1)` x7, medido com `compileScenes` sobre [first-video.js](../../../../tests/helpers/first-video.js)).

| Recurso | Status | Evidência e leitura |
|---|---|---|
| **Keyframes** (t, props, ease por trecho) | Implementado e comprovado | Schema [motion-schema.service.js:81-110](../../../../ui/server/services/motion-schema.service.js#L81); runtime converte para WAAPI e move o `ease` da key para o keyframe anterior ([prototype-bridge-motion.js:25-46](../../../../ui/public/js/modules/prototype-bridge-motion.js#L25)); testes `motion-schema`, `prototype-motion-player`, export real |
| **Easing: palavras-chave** | Implementado e comprovado | `linear, ease, ease-in, ease-out, ease-in-out, step-start, step-end` ([motion-schema.service.js:18](../../../../ui/server/services/motion-schema.service.js#L18)); não existe `steps(n)` |
| **Easing: cubic-bezier** | Parcialmente implementado | aceita só x em [0,1]; y livre ([motion-schema.service.js:39](../../../../ui/server/services/motion-schema.service.js#L39)), então overshoot (y>1) é possível, mas **nenhum bloco usa**. O único bezier dos blocos tem y2=1 (sem passar do alvo). Biblioteca de curvas nomeadas: não existe |
| **Spring / física** | Planejado (inexistente) | nenhuma ocorrência no schema, runtime ou blocos. Só dá para aproximar com bezier com overshoot ou muitas keys (limite 100 por faixa) |
| **Stagger** | Parcialmente implementado | só dentro de blocos, calculado à mão: palavra a palavra ([kinetic-caption.js:38-41](../../../../ui/server/services/video-blocks/kinetic-caption.js#L38)) e tags do prompt a 160 ms ([prompt-typewriter.js:58-62](../../../../ui/server/services/video-blocks/prompt-typewriter.js#L58)). Não há primitiva de stagger no contrato nem parâmetro de ritmo |
| **Fases enter / hold / exit** | Parcialmente implementado | todo bloco só tem **enter**; o hold é estático e **não existe exit**: a cena some por corte seco `step-end` ([video-scenes-compile.service.js:23-29](../../../../ui/server/services/video-scenes-compile.service.js#L23)). Sem movimento durante o hold (respiração, zoom lento) |
| **Transições** | Parcialmente implementado | `TRANSITIONS = {"cut"}` ([video-scenes-schema.service.js:24](../../../../ui/server/services/video-scenes-schema.service.js#L24)); `transition_in` é validado e **ignorado** pelo compilador (nenhuma leitura em compile ou blocos). Fade, slide, wipe: Planejado (30.11, [ADR-023:24](../../../../docs/harness-evolution/03-decisions/ADR-023-video-from-scenes.md#L24)) |
| **Câmera / zoom** | Recomendação nova | não há. Dificuldade estrutural: motion@1 aceita **uma faixa por alvo** (`duplicate_target`, [motion-schema.service.js:166](../../../../ui/server/services/motion-schema.service.js#L166)) e `sc{i}` já tem a faixa de visibilidade; zoom na cena exige elemento envoltório que o compilador não cria ([video-scenes-compile.service.js:75](../../../../ui/server/services/video-scenes-compile.service.js#L75)) |
| **Parallax** | Recomendação nova | sem camadas com velocidades; ver camadas abaixo |
| **Camadas / agrupamento** | Parcialmente implementado | cada cena é um `div` absoluto; blocos são irmãos em slots. Não há `z-index`, grupos nem hierarquia pai-filho animável pelo contrato; só dá para posicionar em `top`, `center`, `bottom` ([common.js:20-24](../../../../ui/server/services/video-blocks/common.js#L20)) |
| **Máscaras e reveals (clip-path)** | Implementado, não validado | `clip-path` está em `ALLOWED_PROPS` ([motion-schema.service.js:14-17](../../../../ui/server/services/motion-schema.service.js#L14)) e é usado em um ponto: a palavra-chave do CTA ([cta-comment.js:30-32](../../../../ui/server/services/video-blocks/cta-comment.js#L30)). `grep clip-path tests/*.js` não acha teste dedicado; só aparece indiretamente no export do primeiro vídeo |
| **Props animáveis sem uso** | Implementado, não validado | `filter`, `color`, `background-color`, `stroke-dashoffset`, `height`, `border-radius` são aceitos e interpolados, nenhum bloco usa. `stroke-dashoffset` permitiria desenhar linhas SVG, mas não há bloco SVG |
| **Animação tipográfica** | Parcialmente implementado | legenda palavra a palavra com subida de 18 px e fade de 220 ms ([kinetic-caption.js:10,31,39-40](../../../../ui/server/services/video-blocks/kinetic-caption.js#L10)); máquina de escrever por `width` em `ch` com `step-end`, uma faixa por linha com 1 key por caractere ([prompt-typewriter.js:50-52](../../../../ui/server/services/video-blocks/prompt-typewriter.js#L50)). Sem destaque por palavra animado (só cor), sem quebra por letra, sem ênfase em escala |
| **Infográficos** | Planejado (inexistente) | só 5 blocos ([video-blocks/index.js:12-18](../../../../ui/server/services/video-blocks/index.js#L12)); nenhum com número crescendo, barra, linha do tempo, lista ou ícone. Também não existe bloco de imagem: o texto do contrato proíbe `url(`, `data:` e `http` ([video-scenes-schema.service.js:29](../../../../ui/server/services/video-scenes-schema.service.js#L29)) |
| **Elementos de UI** | Implementado e comprovado | `chip` (cartão), `cta-comment` (campo de comentário e pílula), `prompt-typewriter` (cartão de prompt); testes de borda de texto ([video-blocks-layout.test.js:25-48](../../../../tests/video-blocks-layout.test.js#L25)) e exportação ([video-scenes-first-video.test.js:61-96](../../../../tests/video-scenes-first-video.test.js#L61)) |
| **Perfil de estilo** | Parcialmente implementado | existe **um** preset, `editorial.json`: 3 fundos, 3 fontes, `textScale` 34/58/112 px, `safeArea` ([editorial.json:4-15](../../../../ui/server/services/video-style-presets/editorial.json#L4)). Pasta de presets só tem esse arquivo; "perfil por referências" ainda não existe (resumo-para-revisao.md, "Falta") |
| **Sincronia de áudio: legenda x voz** | Implementado, não validado | pipeline completo ([video-scenes-timing.service.js:112-133](../../../../ui/server/services/video-scenes-timing.service.js#L112)); `sync-real.json` mostra deriva de 8,7 ms no início da fala e `speechMs` 2910 em uma cena. Testes usam voz e transcritor falsos; um teste usa o real e é pulado onde não há motor. Precisão palavra a palavra: não medida (o resumo e o `_status.md` admitem) |
| **Voz** | Implementado, não validado | só Windows, 16 kHz mono ([video-voice.service.js:44-49](../../../../ui/server/services/video-voice.service.js#L44)). Qualidade percebida: não verificada por mim (sem áudio); o README do spike diz que "o autor não pôde julgar de ouvido" |
| **Mistura de áudio no MP4** | Planejado | export só tem faixa de vídeo ([motion-export-encoder.browser.js:49-50](../../../../ui/server/services/motion-export-encoder.browser.js#L49)). A mediabunny 1.65.2 instalada expõe `AudioBufferSource` e `AudioSampleSource` (`media-source.d.ts` no `node_modules` do repo principal), então o caminho "sem ffmpeg" do [ADR-024:40](../../../../docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md#L40) é tecnicamente aberto; ninguém o exercitou (história 30.09) |
| **Efeitos sonoros (sfx)** | Parcialmente implementado | o contrato guarda `sfx[{t, cue}]` ([video-scenes-schema.service.js:88-99](../../../../ui/server/services/video-scenes-schema.service.js#L88)), mas compilador e blocos **nunca leem** `sfx`; o [ADR-024:8](../../../../docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md#L8) confirma "armazenados e nunca tocados". Os 5 mp3 em `audio-spike/` vêm de `tools/video-spike/audio-fx.js` e não se ligam a nenhum cue |
| **Música e mix (ducking, volumes)** | Recomendação nova | [ADR-024:29](../../../../docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md#L29) decidiu "sem música nesta versão"; nada de mixagem existe |
| **Painel de keyframes do Atelier** | Implementado e comprovado (para telas comuns) | `motion-timeline-*.js` com testes `motion-timeline-ui/state/history`. Easings oferecidos na UI: só os 5 de [motion-timeline-state.js:6](../../../../ui/public/js/modules/motion-timeline-state.js#L6) mais bezier. Para o **vídeo compilado**, edição manual não foi validada (ver 4.9) |
| **Reprodução do vídeo no Atelier** | Implementado e comprovado (runtime) | teste de navegador real do corte seco ([video-scenes-player.test.js:1-25](../../../../tests/video-scenes-player.test.js#L1)); a validação humana no Atelier segue pendente |
| **Painel de cenas na interface** | Planejado | nenhuma referência a `video-scenes` em `ui/public` nem `ui/web`; a ilha `ui/web/src/islands/video` é do fluxo de clipes gravados (outra feature) |

---

## 3. Componentes reaproveitáveis

| Componente | Reuso para Motion 2.0 | Observação |
|---|---|---|
| Contrato `video-scenes@1` | Base para uma versão 2 com layout, fases e transições | validação pura, mensagens com caminho, testes. Mantém o agente escrevendo **dados**, nunca HTML ([video-scenes-tools.service.js:16](../../../../ui/server/services/video-scenes-tools.service.js#L16)) |
| Interface de bloco `(props, ctx) -> {html, tracks, minDuration}` | Pronta para novos blocos | determinística, sem relógio nem aleatório ([common.js:1-14](../../../../ui/server/services/video-blocks/common.js#L1)); `fits` gera aviso, não erro |
| `inSlot` com safe area | Ponto único para introduzir grade e layout | hoje só recorta uma faixa vertical e centraliza ([common.js:90-100](../../../../ui/server/services/video-blocks/common.js#L90)) |
| `px(ctx, base)` e `textScale` | Escala tipográfica por formato | [common.js:48](../../../../ui/server/services/video-blocks/common.js#L48); falta usar o tamanho mínimo legível |
| `track()` | Garante keys estritamente crescentes após o recorte à cena | [common.js:79-84](../../../../ui/server/services/video-blocks/common.js#L79) |
| Perfil de estilo e validação de contraste | Estender para direção de arte (paleta, ritmo, curvas) | contraste e fontes abertas já validados ([video-style-profiles.service.js:17-19,33](../../../../ui/server/services/video-style-profiles.service.js#L17)) |
| Compilador cena -> tela + motion | Mantém player, histórico e export do EP-24 sem mudança | [video-scenes-store.service.js:1-8](../../../../ui/server/services/video-scenes-store.service.js#L1) |
| Runtime WAAPI com seek determinístico | Boa base: export por quadro é exato | `seek(ms)` espera 2 frames ([prototype-bridge-motion.js:142-148](../../../../ui/public/js/modules/prototype-bridge-motion.js#L142)) |
| Exportador (Chrome headless + WebCodecs) | Reuso direto; falta trilha de áudio | fila com cancelamento e timeout ([motion-export-queue.service.js:12](../../../../ui/server/services/motion-export-queue.service.js#L12)) |
| Pipeline de voz + whisper + alinhamento | Reuso para qualquer motor de voz, pois `Voice` é interface | [video-voice.service.js:33-38](../../../../ui/server/services/video-voice.service.js#L33); `alignWords` é puro e testável |
| Aprovação por hash do roteiro | Reuso, com ajuste (seção 6) | |
| Aprovação de vídeo final por SHA-256 do arquivo (EP-27.09) | Reuso para aprovar o MP4 gerado | [video-approval.service.js:26-62](../../../../ui/server/services/video-approval.service.js#L26) |
| `mediabunny` (já na versão 1.65.2) | Entrada de áudio no MP4 | [package.json do repo principal](../../../../../../../package.json#L66) |
| Painel de keyframes do Atelier | Ferramenta de ajuste fino, desde que a fonte e o motion não divirjam | ver 4.9 |

---

## 4. Problemas arquiteturais e causa-raiz de cada queixa

Evidência visual: os 8 quadros em [primeiro-video/](../primeiro-video/). Medidas de texto calculadas do `editorial.json` (`small` 34, `medium` 58, `large` 112 px em 1080 de largura).

### 4.1 Pouca animação e repetitiva

Causas no código:

- O vocabulário de movimento é uma receita fixa por bloco: opacidade 0 -> 1 com translação curta ou escala. Soma do primeiro vídeo: 60 faixas, **só** `opacity`, `transform`, `width` e `clip-path`; 43 `ease-out`, 7 um bezier suave, 60 `step-end` (todos os cortes e a digitação). Nenhum overshoot, nenhum `ease-in-out`.
- Cada elemento anima **uma vez**, na entrada ([kinetic-caption.js:38-41](../../../../ui/server/services/video-blocks/kinetic-caption.js#L38), [chip.js:22-25](../../../../ui/server/services/video-blocks/chip.js#L22)). Depois fica parado até o corte. Não há saída (exit), nem movimento de fundo (hold vivo).
- Fundo sem animação: cada cena é uma cor chapada ([video-scenes-compile.service.js:75](../../../../ui/server/services/video-scenes-compile.service.js#L75)). Entre cenas, só corte seco.
- Os 5 blocos são o teto do vocabulário e `BLOCK_TYPES` fecha a lista ([video-scenes-schema.service.js:23](../../../../ui/server/services/video-scenes-schema.service.js#L23)). O agente não consegue pedir nada fora deles.
- Repetição concreta: `step-number` + `kinetic-caption` aparece em 4 das 8 cenas (roteiro, aprovação, cenas, exporta), com a mesma geometria; só a cor de fundo muda ([first-video.js:12-25](../../../../tests/helpers/first-video.js#L12)).
- Tentar enriquecer esbarra em tetos: uma faixa por alvo, 200 faixas, 100 keys por faixa, 64 KB de motion ([motion-schema.service.js:9-13](../../../../ui/server/services/motion-schema.service.js#L9), [video-scenes-compile.service.js:14,91-94](../../../../ui/server/services/video-scenes-compile.service.js#L14)). A legenda gasta 1 faixa por palavra e a digitação 1 faixa por linha com 1 key por caractere; só a cena "cenas" usa 11 faixas. Com stagger e exit por elemento, um vídeo de 60 s bate em 200 faixas.

### 4.2 Composição bagunçada em algumas cenas

Causas:

- Posição é **fixa por faixa vertical**, não por layout: `top` 8% a 30%, `center` 30% a 70%, `bottom` 70% a 88% ([common.js:20-24](../../../../ui/server/services/video-blocks/common.js#L20)), recortadas pela safe area do perfil. Cada bloco se alinha ao topo, centro ou fundo da sua faixa ([common.js:90-100](../../../../ui/server/services/video-blocks/common.js#L90)). Não há grade, nem colunas, nem relação entre blocos.
- Os blocos **não se conhecem**: se dois blocos usam o mesmo slot, sobrepõem-se; o compilador não detecta colisão entre blocos da mesma cena ([video-scenes-compile.service.js:60-72](../../../../ui/server/services/video-scenes-compile.service.js#L60)). O teste de borda ([video-blocks-layout.test.js:25-48](../../../../tests/video-blocks-layout.test.js#L25)) renderiza o pior texto de **cada bloco isolado**, nunca a composição da cena.
- Quem escolhe o slot é o modelo (`slot` livre nas props, com default por tipo). Um slot errado gera cena torta sem aviso. Observado: no quadro 08, a legenda foi para `top` e o CTA ficou no centro, com ~600 px vazios entre eles.
- O teste do primeiro vídeo só confere se o texto existe no DOM e se o quadro tem mais de 8 KB ([video-scenes-first-video.test.js:84-91](../../../../tests/video-scenes-first-video.test.js#L84)); a única medida de posição é a origem do quadro `[0,0,1080,1920]` (L74). Nenhum teste mede hierarquia, vazio ou sobreposição na cena composta.

### 4.3 Texto pequeno para celular

Tamanhos reais, em px na tela de 1080 de largura (num celular de ~390 pt, divida por ~2,8):

| Elemento | Fórmula | px | ~pt no celular | Fonte |
|---|---|---|---|---|
| Legenda | `medium` 58 | 58 | ~21 | [kinetic-caption.js:30](../../../../ui/server/services/video-blocks/kinetic-caption.js#L30) |
| Número do passo | `large` 112 x 1,5 | 168 | ~60 | [step-number.js:15](../../../../ui/server/services/video-blocks/step-number.js#L15) |
| Rótulo "PASSO" | `small` 34 x 0,55 | ~19 | ~7 | [step-number.js:16](../../../../ui/server/services/video-blocks/step-number.js#L16) |
| Rótulo do chip "SKILL" | 34 x 0,5 | 17 | ~6 | [chip.js:20](../../../../ui/server/services/video-blocks/chip.js#L20) |
| Comando mono do chip | 34 x 0,62 | ~21 | ~7,5 | [chip.js:16](../../../../ui/server/services/video-blocks/chip.js#L16) |
| Título do chip | 34 x 1,35 | ~46 | ~16 | [chip.js:21](../../../../ui/server/services/video-blocks/chip.js#L21) |
| Texto do prompt digitado | `small` 34 | 34 | ~12 | [prompt-typewriter.js:39](../../../../ui/server/services/video-blocks/prompt-typewriter.js#L39) |
| Tags do prompt | 34 x 0,7 | ~24 | ~8,5 | [prompt-typewriter.js:63](../../../../ui/server/services/video-blocks/prompt-typewriter.js#L63) |
| Recompensa do CTA ("o passo a passo") | 34 x 0,75 | ~25 | ~9 | [cta-comment.js:21](../../../../ui/server/services/video-blocks/cta-comment.js#L21) |

Causa: `textScale` é um conjunto de três valores fixos, e metade dos textos de apoio derivam de `small` multiplicado por um fator menor que 1, sem **piso** de legibilidade. O validador do perfil só exige `small < medium < large` entre 16 e 400 px ([video-style-profiles.service.js:86-92](../../../../ui/server/services/video-style-profiles.service.js#L86)): um perfil com `small` 16 passaria. O próprio `resumo-para-revisao.md` registra "falta escala de texto". Nos quadros 02, 05 e 08 o texto de apoio ocupa menos de 3% da altura do quadro. A legenda principal (58 px, ~21 pt) é aceitável para um vídeo vertical comum, mas pequena frente ao padrão de reels com legenda de 80 a 110 px.

### 4.4 Sem direção de arte consistente entre cenas

- Direção de arte = 3 fundos alternados (escuro `#1C1B1A`, creme `#EFE6D8`, terracota `#B84626`) escolhidos **por cena pelo modelo** ([editorial.json:4-8](../../../../ui/server/services/video-style-presets/editorial.json#L4)). Sequência do primeiro vídeo: a, b, c, a, b, c, a, b ([first-video.js:8-27](../../../../tests/helpers/first-video.js#L8)), isto é, rodízio mecânico, sem relação com o conteúdo, com o ritmo ou com um arco narrativo.
- Não existe grid, iconografia, forma gráfica, textura, ilustração ou elemento recorrente. Cada cena é "texto sobre cor chapada"; a única decoração é o cartão arredondado. Os quadros 01, 03, 04, 06, 07 parecem slides de apresentação, não vídeo.
- Preset único, sem curvas nem ritmo no perfil: tempo e easing estão cravados dentro de cada bloco (`IN_MS = 220`, `450`, `400`), então trocar de "estilo" não mudaria o movimento.
- A cor de destaque também é fixa por fundo: bg-c usa preto como acento ([editorial.json:7](../../../../ui/server/services/video-style-presets/editorial.json#L7)), o que nos quadros 03 e 06 faz a palavra-chave ("roteiro", "toca") ficar **escura sobre terracota**, com menos destaque que o texto claro ao redor. Medido visualmente: o acento perde força nesse fundo.

### 4.5 Crítica visual dos 8 quadros

| Quadro | O que há | Foco | Hierarquia | Espaço vazio | Texto |
|---|---|---|---|---|---|
| [01-abertura](../primeiro-video/01-abertura.png) | uma linha de legenda no centro | claro (único elemento) | nenhuma: só um nível | ~90% do quadro vazio | 58 px, ocupa ~76% da largura, mas só 3% da altura; abertura sem gancho visual |
| [02-pedido](../primeiro-video/02-pedido.png) | chip escuro no centro + legenda embaixo | o chip | título > comando > rótulo, razoável | ~45% acima do chip e ~25% abaixo; chip e legenda separados por ~600 px | rótulo "SKILL" ~17 px e comando ~21 px: ilegíveis no celular |
| [03-roteiro](../primeiro-video/03-roteiro.png) | "01" no topo, legenda embaixo | numeral | bom contraste de escala | ~65% do quadro é terracota chapado no meio | o "PASSO" minúsculo flutua longe do número; acento preto sobre vermelho |
| [04-aprovacao](../primeiro-video/04-aprovacao.png) | idem 03 com fundo escuro | numeral | idem | idem; **mesma composição** que 03 | idem |
| [05-cenas](../primeiro-video/05-cenas.png) | "03", cartão de prompt, 2 tags, legenda | cartão | competem 3 grupos; a legenda embaixo repete o que o cartão já diz | cartão ocupa ~9% da altura; ~1000 px vazios no meio superior e entre cartão e legenda | prompt 34 px e tags ~24 px: pequenos; é a cena mais "composta" e ainda assim solta |
| [06-player](../primeiro-video/06-player.png) | uma linha no centro | claro | só um nível | ~90% vazio | idem 01 sobre terracota |
| [07-exporta](../primeiro-video/07-exporta.png) | "04" + legenda | numeral | boa escala | ~65% vazio, idem 03/04 | idem |
| [08-chamada](../primeiro-video/08-chamada.png) | legenda no topo, "Comenta" + pílula HARNESS + recompensa | pílula | boa no grupo central | legenda no topo e CTA no centro sem relação, com buraco entre eles | recompensa ~25 px; o círculo vazio dentro da pílula não lê como "campo de comentário" |

Síntese: todos os quadros usam menos de ~15% da área para conteúdo; nenhum ponto focal compete com outro, mas também nenhum quadro sustenta 4 a 5 s sozinho. O conteúdo das cenas é **uma frase curta por cena**, o que torna o vídeo um carrossel de slides com corte seco.

### 4.6 Voz robótica

- O motor é o SAPI Maria Desktop (voz embutida do Windows, 16 kHz mono) ([video-voice.service.js:11,27](../../../../ui/server/services/video-voice.service.js#L11)). A decisão (ADR-024) foi "voz local basta para o MVP", sem prosódia, SSML ou ajuste de ritmo; só `Speak(texto)`.
- O áudio fica em 16 kHz mono porque é o formato que o Whisper local lê ([video-voice.service.js:7](../../../../ui/server/services/video-voice.service.js#L7)); a mesma `.wav` seria a que entraria no MP4, a menos que se gere outra para a mistura. Isso limita a qualidade final.
- Posso afirmar o desenho; **não** consigo ouvir. O README do spike diz: "O autor não pôde julgar de ouvido".

### 4.7 Narração não natural ou sem gramática

Causa estrutural: **a narração é a própria legenda**. `captionOf` pega o primeiro `kinetic-caption` da cena e o texto dele é o que a voz fala ([video-scenes-timing.service.js:26-29,120](../../../../ui/server/services/video-scenes-timing.service.js#L26)). Não existe um campo "fala" separado da "tela".

- As regras do agente pedem "1 a 4 palavras por batida" ([video-scenes-tools.service.js:17](../../../../ui/server/services/video-scenes-tools.service.js#L17)), logo a fala vira fragmentos ("em uma frase", "voce aprova antes").
- O roteiro só tem `{id, text}` por cena ([video-script.service.js:64-72](../../../../ui/server/services/video-script.service.js#L64)): um texto serve a tela, a fala e a aprovação.
- O primeiro vídeo está **sem acentos** ("voce", "video", "propoe") ([first-video.js:8-27](../../../../tests/helpers/first-video.js#L8)). Isso lê mal na tela e faz o SAPI pronunciar errado; o JSON do spike mostra o efeito: o Whisper ouviu "Volt pede" para "Você pede" e "propoi" para "propõe" ([voz-local-maria-palavras.json](../audio-spike/voz-local-maria-palavras.json)). Observação: o mp3 do spike lê um **texto corrido diferente** do das legendas ("Hoje eu vou mostrar como criar um vídeo do zero, sem editor..."), então ele não representa o que o pipeline falaria.
- Sem revisão de linguagem: o texto vai direto do modelo para tela, voz e aprovação; só `UNSAFE_TEXT_RE` e o limite de 120 caracteres checam ([video-scenes-schema.service.js:29,44-49](../../../../ui/server/services/video-scenes-schema.service.js#L44)).
- Como o tempo da cena é a duração da fala + 300 ms, frases curtas encolheram o vídeo de 35 s para ~18 s (valor do `resumo-para-revisao.md`; não achei o artefato que o prove).

### 4.8 Sem música nem mixagem

- Contrato guarda `sfx`, mas ele é **letra morta**: compile e blocos não o leem. `transition_in` idem.
- Export sem trilha de áudio ([motion-export-encoder.browser.js:49-50](../../../../ui/server/services/motion-export-encoder.browser.js#L49)); o `primeiro-video.mp4` é mudo por desenho (README).
- Nada decide volume, ducking, curva de música, loudness. [ADR-024:29](../../../../docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md#L29) adiou música.
- Os efeitos de `audio-spike` (click, pop, whoosh, typing, stamp) foram sintetizados por código, mas nenhum cue de bloco os dispara; o vínculo animação -> som não existe.

### 4.9 Reprodução e edição no Atelier sem validação

- Edição manual do vídeo compilado conflita com o fluxo por cenas: cada `saveVideoScenes` regrava `screens/video.html` e o `motion` inteiros a partir da fonte ([video-scenes-store.service.js:81-86](../../../../ui/server/services/video-scenes-store.service.js#L81)). Ajustes feitos no painel de keyframes ([motion-timeline-panel.js:8-11](../../../../ui/public/js/modules/motion-timeline-panel.js#L8)) alteram só o `video.motion.json`, e são **perdidos** no próximo `video_scenes_write` ou `patch`. A fonte de verdade é `data/video-scenes.json`; o painel não a atualiza.
- O agente também tem `atelier_write_screen`, que grava `screens/*.html` ([atelier-tools.service.js:46](../../../../ui/server/services/atelier-tools.service.js#L46)); sobre a tela `video` ele a desalinharia da fonte. Não verifiquei se há proteção (marcado em "não verificado").
- Não existe painel de cenas, nem pré-visualização de voz, nem indicação de sincronia no Atelier. A ação "validar reprodução" ficou pendente de pessoa (README do primeiro vídeo).

### 4.10 Outros achados de arquitetura

- Escala de tempo: duração da cena é decidida pelo agente (`dur` em ms) ou pela fala; blocos distribuem a animação **proporcionalmente à cena** (legenda sem `wordTimes` espalha as palavras por `dur / n`, [kinetic-caption.js:17](../../../../ui/server/services/video-blocks/kinetic-caption.js#L17)), por isso `growToFitBlocks` precisa iterar até 8 rodadas recompilando ([video-scenes-timing.service.js:92-104](../../../../ui/server/services/video-scenes-timing.service.js#L92)).
- `wordTimes` só existe na legenda; os demais blocos (cartão, chip, CTA) não se sincronizam com a voz.
- `video_scenes_patch` aceita `blocks` e `dur` livremente e **não reexecuta nenhuma checagem de roteiro** ([video-scenes-tools.service.js:89-101](../../../../ui/server/services/video-scenes-tools.service.js#L89)); detalhe na seção 6.

---

## 5. Dependências e limitações técnicas

| Item | Limite ou dependência | Evidência |
|---|---|---|
| Voz | **só Windows** (`win32`); outros sistemas falham com `voice_unavailable`; texto de 1 a 600 caracteres; timeout de 60 s; depende de `powershell.exe` | [video-voice.service.js:12-13,44-49](../../../../ui/server/services/video-voice.service.js#L12) |
| Transcrição | faster-whisper local do 27.04, modelo `small`, `allowDownload: false`; erro `transcriber_unavailable` se o motor não estiver instalado | [video-scenes-timing.service.js:38-50](../../../../ui/server/services/video-scenes-timing.service.js#L38) |
| Custo de tempo da voz | 86 s para 8 cenas (resumo-para-revisao.md); só reaproveita por cache de texto igual | [video-scenes-timing.service.js:70-77](../../../../ui/server/services/video-scenes-timing.service.js#L70) |
| Precisão do alinhamento | transcrição varia de -170 a +200 ms contra a energia do áudio; só o início da 1ª palavra e o fim da fala são ajustados ao áudio | [video-scenes-timing.service.js:57-61](../../../../ui/server/services/video-scenes-timing.service.js#L57) |
| Export | Chrome ou Edge instalado + Playwright; 1 PNG por quadro; **sem ffmpeg** por decisão do ADR-018; 1050 quadros em 140,7 s = 0,134 s/quadro (cerca de 4x o tempo real a 30 fps) | [resultado.json](../primeiro-video/resultado.json), [motion-export-run.service.js:65-69](../../../../ui/server/services/motion-export-run.service.js#L65) |
| Estimativa derivada | 60 s a 30 fps leva ~4 min; 60 s a 60 fps (3600 quadros) ~8 min, perto do timeout de 10 min do job. Cálculo meu a partir do tempo medido, não medido de fato | [motion-export-queue.service.js:12](../../../../ui/server/services/motion-export-queue.service.js#L12) |
| Navegador no export | só origem própria e CDNs de fonte e ícone; fontes vêm do Google Fonts (precisa de rede ou cache do navegador) | [motion-export-capture.service.js:9,20-26](../../../../ui/server/services/motion-export-capture.service.js#L9), [video-style-profiles.service.js:124-129](../../../../ui/server/services/video-style-profiles.service.js#L124) |
| ffmpeg | opcional; não instalado na máquina de referência; só entraria se o áudio via WebCodecs falhar | [ADR-018:10,30,55](../../../../docs/harness-evolution/03-decisions/ADR-018-motion-timeline-format.md#L10), [ADR-024:40](../../../../docs/harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md#L40) |
| Teto de duração | 60 s no total, 10 s por cena (1 a 10 s) | [video-scenes-schema.service.js:12-15](../../../../ui/server/services/video-scenes-schema.service.js#L12) |
| Teto de faixas | 200 faixas; 100 keys por faixa; 1 faixa por alvo; 200 caracteres por valor | [motion-schema.service.js:9-13,166](../../../../ui/server/services/motion-schema.service.js#L9) |
| Tamanho do timeline | 64 KB no store; o primeiro vídeo usa 29 KB (29 094 bytes medidos) para 35 s | [video-scenes-compile.service.js:14,91-94](../../../../ui/server/services/video-scenes-compile.service.js#L14), [motion-store.service.js:13](../../../../ui/server/services/motion-store.service.js#L13) |
| Texto e conteúdo | só texto puro (sem `<`, `>`, URL, `data:`); sem imagem, SVG ou ícone | [video-scenes-schema.service.js:29](../../../../ui/server/services/video-scenes-schema.service.js#L29) |
| Fontes | lista fechada de 9 famílias abertas | [video-style-profiles.service.js:17](../../../../ui/server/services/video-style-profiles.service.js#L17) |
| Blocos | 5 tipos, 6 por cena, texto até 120 caracteres | [video-scenes-schema.service.js:16,18,23](../../../../ui/server/services/video-scenes-schema.service.js#L16) |
| Easing | sem `steps(n)`, sem spring, bezier com x em [0,1] | [motion-schema.service.js:18,39](../../../../ui/server/services/motion-schema.service.js#L18) |
| Animações simultâneas na mesma prop | uma faixa por alvo; duas propriedades com tempos diferentes no mesmo elemento precisam dividir as mesmas keys (o runtime preenche valores faltantes por carry) | [prototype-bridge-motion.js:25-37](../../../../ui/public/js/modules/prototype-bridge-motion.js#L25) |
| Perfis | 1 preset (`editorial`) | [video-style-presets/](../../../../ui/server/services/video-style-presets/editorial.json) |

---

## 6. Mecanismo de aprovação do roteiro

Tudo em [video-script.service.js](../../../../ui/server/services/video-script.service.js), chamado por [video-scenes-tools.service.js](../../../../ui/server/services/video-scenes-tools.service.js) e [atelier-agent-loop.service.js](../../../../ui/server/services/atelier-agent-loop.service.js).

1. **Proposta.** O agente chama `video_scenes_propose {title, lines[{id,text}]}` ([video-scenes-tools.service.js:77-81](../../../../ui/server/services/video-scenes-tools.service.js#L77)). `proposeScript` valida título, ids (`^[a-z0-9][a-z0-9-]{0,31}$`, sem repetição) e texto puro de até 120 caracteres, e grava `data/video-script.json` com `state: "awaiting_approval"` e `hash` ([video-script.service.js:59-76](../../../../ui/server/services/video-script.service.js#L59)). Uma nova proposta **substitui** a anterior e derruba a aprovação (L55-58).
2. **Hash.** `hashLines` = SHA-256 de `JSON.stringify(lines.map(l => [l.id, l.text]))`, cortado em 12 hex ([video-script.service.js:37](../../../../ui/server/services/video-script.service.js#L37)). Cobre **só id e texto das linhas**; não cobre título, `dur`, fundo, blocos, estilo nem formato.
3. **Suspensão.** A ferramenta devolve `yieldsControl: true` com uma pergunta ("Aprovo" / "Quero ajustar") e a lista do roteiro ([video-scenes-tools.service.js:80](../../../../ui/server/services/video-scenes-tools.service.js#L80)); o loop para e espera a pessoa.
4. **Aprovação.** Não é ferramenta do agente (não há `video_scenes_approve`; ver `VIDEO_TOOL_DEFINITIONS`, L23-46). Em cada mensagem da pessoa, o loop chama `approveFromReply(projectDir, protoId, userPrompt)` **antes** de o modelo ver o pedido ([atelier-agent-loop.service.js:14-16](../../../../ui/server/services/atelier-agent-loop.service.js#L14)). Só aprova se a resposta casar com `APPROVAL_RE`: resposta curta `aprovo|aprovado|aprovar|aprovei|pode seguir/criar/gerar/fazer|segue|manda ver|isso mesmo|ok|sim`, com pontuação final opcional ([video-script.service.js:18,97-103](../../../../ui/server/services/video-script.service.js#L18)). Frase com ajuste ("troca a cena 2 ... depois eu aprovo") **não** aprova; coberto pelo teste [video-scenes-tools.test.js:69-75](../../../../tests/video-scenes-tools.test.js#L69).
5. **Efeito.** `approveScript` exige `state === "awaiting_approval"`, aprovador não vazio e `hash === hashLines(lines)` (detecta edição manual do arquivo); grava `state: "approved"`, `approvedBy` (`"chat"` quando vem da resposta) e `approvedAt` ([video-script.service.js:82-91](../../../../ui/server/services/video-script.service.js#L82)). Escrita atômica por arquivo temporário e `rename`.
6. **Porta de entrada das cenas.** `video_scenes_write` chama `approvalProblem(script, doc)` antes de gravar ([video-scenes-tools.service.js:83-84](../../../../ui/server/services/video-scenes-tools.service.js#L83)): exige roteiro aprovado, hash íntegro, e que os `id` das cenas sejam **exatamente** os do roteiro, na mesma ordem ([video-script.service.js:109-119](../../../../ui/server/services/video-script.service.js#L109)). O teste CP-26 prova que antes de "aprovo" a gravação falha e depois funciona ([video-scenes-first-video.test.js:44-58](../../../../tests/video-scenes-first-video.test.js#L44)).
7. **Outro mecanismo, outra coisa.** [video-approval.service.js](../../../../ui/server/services/video-approval.service.js) (EP-27.09) aprova um **arquivo de vídeo final** pelo SHA-256 do arquivo conferido; não tem relação com o roteiro e não é chamado pelo fluxo de cenas.

Lacunas que o código mostra, relevantes para Motion 2.0 (se a aprovação precisar valer para fala, ritmo e direção de arte):

| Lacuna | Evidência |
|---|---|
| O texto das **cenas** não é comparado com o texto aprovado; só os ids. O agente pode aprovar "voce aprova antes" e gravar outra legenda | [video-script.service.js:113-117](../../../../ui/server/services/video-script.service.js#L113) |
| `video_scenes_patch` altera `blocks` e `dur` depois da aprovação sem reaprovar | [video-scenes-tools.service.js:89-101](../../../../ui/server/services/video-scenes-tools.service.js#L89) |
| "ok" e "sim" aprovam qualquer roteiro em espera, inclusive como resposta a uma pergunta sobre outra coisa | [video-script.service.js:18](../../../../ui/server/services/video-script.service.js#L18) |
| `approvedBy` é sempre `"chat"`; não identifica a pessoa | [atelier-agent-loop.service.js:55](../../../../ui/server/services/atelier-agent-loop.service.js#L55), [video-script.service.js:100](../../../../ui/server/services/video-script.service.js#L100) |
| Não há aprovação da **fala** nem da direção de arte, e nem do vídeo final no mesmo fluxo | (ausência no código) |

---

## 7. O que o código contradiz nos relatos

| Relato | O que o código e os arquivos mostram |
|---|---|
| `_status.md`: 30.06 "aceita ... MP4 assistido pela pessoa, CP-29" ([_status.md:5-9](../_status.md#L5)) | O README do próprio primeiro vídeo lista o CP-29 como "Pendente (manual)" ([primeiro-video/README.md](../primeiro-video/README.md)). E a avaliação posterior do PO reprovou vários pontos |
| `_status.md`: 30.08 "aceita por escuta" | O README do spike diz que o autor não pôde julgar de ouvido; o `resumo-para-revisao.md` diz que a naturalidade "não foi avaliada por quem ouve". Não é possível, só por arquivo, saber quem ouviu |
| `resumo-para-revisao.md`: "o teste confere texto, posição e quadros" | O teste confere texto no DOM, quadro com mais de 8 KB e a origem do quadro `[0,0,1080,1920]`; **não** mede posição, sobreposição nem vazio de blocos ([video-scenes-first-video.test.js:74-91](../../../../tests/video-scenes-first-video.test.js#L74)). A única medida de posição está no teste de pior caso por bloco isolado |
| "Primeiro vídeo de ponta a ponta ... agente" | O documento de cenas é uma fixture escrita à mão ([first-video.js](../../../../tests/helpers/first-video.js)); o CP-26 usa `modelTurn` falso ([video-scenes-first-video.test.js:48-50](../../../../tests/video-scenes-first-video.test.js#L48)). Um modelo real gerando roteiro e cenas não está comprovado por artefato |
| "Efeitos sintetizados" e `sfx[]` como parte do pipeline | `sfx` e `transition_in` são validados e **não lidos** por compilador e blocos; os mp3 de `audio-spike/` não estão ligados a nada |
| "Voz local, alinhamento e ajuste da duração ... com cache" como recurso do fluxo | A função que liga tudo (`syncAndSave`) não é chamada por ferramenta, rota nem UI; só testes a usam |
| Spike de áudio mostra a voz "do vídeo" | `voz-local-maria.mp3` lê um texto corrido diferente das legendas; o pipeline real falaria só as legendas curtas, sem acento |
| "Duração cai de 35 s para 18,4 s" | Só vi `sync-real.json` de **uma** cena (`speechMs` 2910, `audioMs` 3785); não encontrei o artefato com o total de 18,4 s |
| "3 ferramentas ... propor, gravar e ajustar o **roteiro**" | `patch` ajusta **cenas** já gravadas, não o roteiro ([video-scenes-tools.service.js:42-44](../../../../ui/server/services/video-scenes-tools.service.js#L42)) |
| "Aprovação ligada ao hash ... não aprova um roteiro diferente do mostrado" | Verdadeiro para id e texto das linhas; o conteúdo das cenas escrito depois não é amarrado ao hash (seção 6) |

---

## Resumo final da auditoria

Cinco causas-raiz da baixa qualidade, por ordem de impacto:

1. **Layout por faixa vertical fixa, sem composição**: nada une blocos entre si, nada detecta sobreposição ou vazio na cena composta.
2. **Vocabulário de movimento mínimo**: 5 blocos, só entrada, fundo estático, corte seco, uma faixa por alvo e teto de 200 faixas.
3. **Tipografia sem piso de legibilidade**: apoio em 17 a 25 px de 1080 e preset único.
4. **Narração = legenda**: sem campo de fala, sem acento, fragmentos de 1 a 4 palavras, voz SAPI 16 kHz.
5. **Áudio e edição desconectados**: export mudo, `sfx` e `transition_in` ignorados, `syncAndSave` sem rota, e o motion editado no painel é sobrescrito pelo compilador.

Não verificado: qualidade audível da voz e da mistura; se algum caminho permite ao agente reescrever `screens/video.html` via `atelier_write_screen`; o total de 18,4 s; reprodução pelo painel do Atelier com pessoa.
