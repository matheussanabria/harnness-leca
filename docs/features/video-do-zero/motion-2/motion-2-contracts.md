# Harness Motion 2.0: contratos e compatibilidade

Data: 2026-12-03. Contexto em [motion-2-architecture.md](motion-2-architecture.md). Nenhum contrato existente é removido; nenhuma migração destrutiva.

Rótulos: **Implementado e comprovado**, **Implementado, não validado**, **Parcialmente implementado**, **Planejado**, **Recomendação nova**.

## 1. Mapa dos contratos

| Contrato | Estado | Quem escreve | Quem lê | Observação |
|---|---|---|---|---|
| `video-script@1` ([video-script.service.js:73](../../../../ui/server/services/video-script.service.js#L73)) | Implementado e comprovado | ferramenta `video_scenes_propose` | aprovação, gravação de cenas | Linha = `{id, text}` |
| `video-script@2` | Recomendação nova | agente | aprovação A1, voz, compilador | Separa narração, texto de tela e intenção |
| `video-scenes@1` ([video-scenes-schema.service.js:9](../../../../ui/server/services/video-scenes-schema.service.js#L9)) | Implementado e comprovado | agente | compilador | Continua válido, lido pelo adaptador |
| `video-scenes@2` | Recomendação nova | agente (pequeno) | compilador 2 | Intenção, papéis, layout e receitas |
| `style-profile` (perfil da 30.02) | Implementado e comprovado | preset ou pessoa | compilador | Ganha campos novos, todos opcionais (§5) |
| `timing@1` | Recomendação nova (o relatório por cena já existe em [video-scenes-timing.service.js:100](../../../../ui/server/services/video-scenes-timing.service.js#L100), sem ser persistido) | voz e alinhamento | compilador, mixagem, correção manual | — |
| `audio-mix@1` | Recomendação nova | compilador (padrão) e pessoa | mixagem, exportação | — |
| `motion-overrides@1` | Recomendação nova | painel de trilhas | compilador (reaplica) | Protege a edição fina |
| `approval@1` | Recomendação nova (hoje só existe o estado no roteiro) | só a resposta da pessoa | portões A1, A2 e A3 | — |
| `motion@1` (ADR-018) | Implementado e comprovado | **só** o compilador, para vídeo gerado | player, exportação | Emendas aditivas na [arquitetura §5](motion-2-architecture.md) |

Princípio: cada contrato é um JSON pequeno com `schema`, um validador puro (sem I/O, como os atuais) e testes. O agente escreve só `video-script@2` e `video-scenes@2`; o resto é derivado ou editado pela pessoa.

## 2. `video-script@2`

```json
{
  "schema": "video-script@2",
  "title": "Como criar um vídeo com IA",
  "state": "awaiting_approval",
  "hash": "3f9a1c0b7d2e",
  "lines": [
    {
      "id": "abertura",
      "intent": "hook",
      "narration": "Você não precisa de editor para fazer um vídeo como este.",
      "screen": [{ "text": "Sem editor", "span": [3, 4], "role": "focal" }],
      "direction": "Título grande, a palavra 'editor' riscada."
    }
  ]
}
```

| Campo | Regra |
|---|---|
| `narration` | Frase completa em pt-BR, até 300 caracteres. É o que a voz lê. Passa pela normalização (números, siglas) **antes** do hash |
| `screen[].text` | Até 60 caracteres. Fragmentação criativa permitida |
| `screen[].span` | Intervalo `[i, j]` de palavras da narração ao qual o texto de tela corresponde. Dá o tempo da legenda sem depender do texto ser igual |
| `intent` | Um de 9: `hook`, `reveal`, `enumerate`, `contrast`, `quantify`, `emphasize`, `transition-section`, `demo`, `cta` |
| `direction` | Nota livre, até 200 caracteres. Não é compilada, só orienta o agente na etapa de cenas |
| `hash` | sha256 de `[id, intent, narration, screen]` por linha. `direction` fica fora do hash, porque não muda o vídeo |

Compatibilidade: um `video-script@1` é lido como `@2` com `narration = text`, `screen = [{text, span: todas as palavras}]` e `intent = null`. Um roteiro `@1` já aprovado continua aprovado para cenas `@1`.

## 3. `video-scenes@2`

```json
{
  "schema": "video-scenes@2",
  "format": "9:16", "fps": 30, "style": "editorial",
  "script_hash": "3f9a1c0b7d2e",
  "scenes": [
    {
      "id": "abertura", "intent": "hook", "layout": "headline-center",
      "background": "bg-a", "transition_in": "cut",
      "blocks": [
        { "type": "kinetic-title", "role": "focal", "slot": "focus", "screen": 0 },
        { "type": "chip", "role": "secondary", "slot": "label", "props": { "text": "PASSO 1" } }
      ],
      "motion": { "primary": "pop-overshoot", "secondary": "stagger-up", "hold": "camera-drift", "exit": "auto" },
      "sfx": [{ "name": "pop", "at": "focal-in" }]
    }
  ]
}
```

| Campo | Mudança em relação ao `@1` | Regra |
|---|---|---|
| `script_hash` | novo | Igual ao hash A1. Sem ele, a gravação é recusada |
| `dur` | passa a ser opcional | Sem `dur`, vem do `timing@1` (fala mais respiro). Com `dur`, vale como teto |
| `intent` | novo | Igual à intenção da linha aprovada |
| `layout` | novo | Nome de template do perfil (`headline-center`, `number-left-list`, `card-center`, `split-compare`, `stat-hero`, `cta-bottom`). Templates conhecem slots e zonas seguras |
| `blocks[].role` | novo | `focal` (exatamente 1), `secondary`, `label`, `background` |
| `blocks[].slot` | novo | Slot do template. Substitui a posição fixa `top`, `center` ou `bottom` |
| `blocks[].screen` | novo | Índice de `screen[]` da linha. O texto vem do roteiro aprovado, e o agente não reescreve |
| `motion` | novo, opcional | Nomes de receita. Sem ele, valem os padrões da intenção |
| `transition_in` | ampliado | `cut`, `whip-pan`, `scroll`, `punch-zoom`, `flash-cut`. A duração conta dentro da cena nova |
| `sfx[].at` | ampliado | Além de `t` (ms), aceita âncoras: `focal-in`, `secondary-in:<n>`, `word:<i>` |

**Regra de texto (fecha a brecha da aprovação):** um bloco com texto visível pega o texto por `screen`. Ter `props.text` livre num bloco de texto é erro em `@2`. Rótulos curtos (`chip`, até 24 caracteres) ficam livres, mas entram no hash A2.

## 4. Adaptador `@1` para `@2`

Função pura `upgradeScenes(doc1, script) -> doc2`. Ela é aplicada na leitura e nunca grava por cima do arquivo `@1`:
- `kinetic-caption` vira um bloco `role: focal` com `screen: 0` e `layout: "caption-bottom"`.
- Os outros blocos viram `secondary` no slot equivalente à faixa antiga.
- `dur` é mantido.
- `intent` fica `null`, então o compilador usa as receitas `legacy` (a animação atual, idêntica).

Teste de compatibilidade: o primeiro vídeo `@1`, compilado pelo caminho novo com receitas `legacy`, precisa gerar `motion@1` **byte a byte igual** ao de hoje. Esse é o critério de "não quebrou".

## 5. Perfil de estilo, campos novos (opcionais)

| Campo | Exemplo | Uso |
|---|---|---|
| `type.floorPx` | `{ "absolute": 44, "body": 56, "caption": 64 }` | Piso de fonte em 1080 de largura: 44 px para qualquer texto visível, 56 px no corpo, 64 px na legenda principal. O lint recusa abaixo disso |
| `safeArea` | `{ "top": 220, "bottom": 480, "side": 64 }` | Zonas cobertas pela interface do Reels. Valores a confirmar (decisão D1 do [motion design §6](motion-2-motion-design.md)) |
| `easings` | até 3 curvas nomeadas | A personalidade do vídeo. As receitas referenciam por nome |
| `layouts` | lista de templates habilitados | — |
| `rhythm` | `{ "minSceneMs": 1500, "maxSceneMs": 6000, "wordsPerSecond": 2.8 }` | Aviso de cena longa ou de leitura rápida demais |

O campo `textScale` existente continua valendo e é limitado pelo piso.

## 6. `timing@1`

```json
{
  "schema": "timing@1", "scene": "abertura", "audio": "audio/voice/9c1e.wav",
  "fileMs": 3420, "speechStartMs": 180, "speechEndMs": 3110,
  "pauses": [{ "from": 1490, "to": 1720 }],
  "words": [{ "i": 0, "text": "Você", "t0": 180, "t1": 420, "src": "whisper" }],
  "engine": { "voice": "sapi:maria", "aligner": "whisper-small+order" }
}
```

- `src` vale `whisper`, `forced` ou `manual`. Uma marcação manual nunca é sobrescrita por recálculo.
- Fica em cache pelo mesmo hash de hoje (voz, motor e texto), agora sobre `narration`.

## 7. `audio-mix@1`

```json
{
  "schema": "audio-mix@1",
  "loudness": { "targetLufs": -16, "truePeakDb": -1 },
  "tracks": [
    { "kind": "voice", "gainDb": 0 },
    { "kind": "sfx", "gainDb": -6 },
    { "kind": "music", "file": "musica/minha-trilha.mp3", "licence": "own", "gainDb": -18,
      "duck": { "underVoiceDb": -10, "attackMs": 80, "releaseMs": 300 },
      "fadeInMs": 500, "fadeOutMs": 1200 }
  ]
}
```

- `music.licence` é obrigatório: `own`, `cc0` ou `generated`. Sem esse campo, a música não entra no mix.
- O ducking é calculado a partir de `timing@1` (determinístico), sem compressor sidechain.

## 8. `motion-overrides@1` e `approval@1`

- **Overrides:** `{ schema, base_hash, tracks: { "<pid>": [keys...] } }`. O compilador aplica os overrides depois de expandir. Se um pid deixar de existir, o override fica órfão e aparece como aviso, sem ser apagado.
- **Aprovação:** `{ schema, gate: "A1"|"A2"|"A3", artifact, hash, by: "person", at, reply_excerpt }`. Só é gravada pelo caminho de resposta da pessoa (`approveFromReply`). Nenhuma ferramenta do agente escreve esse registro.

## 9. Testes de contrato (mínimo por contrato)

| Contrato | Testes |
|---|---|
| todos | Válido passa. Cada campo inválido dá erro com o caminho do campo. Determinismo: a mesma entrada gera a mesma saída |
| `video-script@2` | O hash muda se `narration`, `screen` ou `intent` mudar, e não muda se só `direction` mudar. Um `@1` é lido como `@2` |
| `video-scenes@2` | Recusa `script_hash` diferente. Recusa texto livre em bloco de texto. Recusa 2 focos. Aceita âncoras de `sfx` |
| adaptador | Primeiro vídeo `@1`: saída `motion@1` byte a byte igual à atual |
| `timing@1` | `src: manual` sobrevive a recálculo |
| `audio-mix@1` | Música sem `licence` é recusada. O ducking cai dentro das janelas de fala |
