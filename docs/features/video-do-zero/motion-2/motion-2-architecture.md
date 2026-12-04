# Harness Motion 2.0: arquitetura proposta

Data: 2026-12-03. Base: [auditoria](motion-2-audit.md), [motion design](motion-2-motion-design.md), [voz e áudio](motion-2-voice-audio.md), [benchmark](motion-2-quality-benchmark.md). Contratos em [motion-2-contracts.md](motion-2-contracts.md); fases em [motion-2-implementation-plan.md](motion-2-implementation-plan.md).

Rótulos usados: **Implementado e comprovado**, **Implementado, não validado**, **Parcialmente implementado**, **Planejado**, **Recomendação nova**.

## 1. Diagnóstico em uma frase

O pipeline está certo e o motor de render é suficiente. O que limita a qualidade é a **falta de camadas de decisão** entre o roteiro e as trilhas:
- Não há intenção narrativa por cena.
- Não há motor de layout (só 3 faixas fixas).
- Não há gramática de movimento (cada bloco tem uma entrada fixa, sem permanência nem saída).
- Não há piso tipográfico.
- A narração é o próprio texto da legenda.

Evidência: o primeiro vídeo fica parado em 91% do tempo (medido com `freezedetect`, [benchmark](motion-2-quality-benchmark.md)). Usa 60 trilhas, só 4 propriedades e 3 easings ([motion design §0](motion-2-motion-design.md)). O texto de apoio tem de 17 a 25 px em 1080 de largura ([auditoria §4.3](motion-2-audit.md)). A voz lê `kinetic-caption.props.text` ([video-scenes-timing.service.js:26-29](../../../../ui/server/services/video-scenes-timing.service.js#L26-L29)).

**Conclusão:** evoluir os componentes, sem reconstruir o pipeline. A troca de renderizador não se justifica: falta vocabulário, não motor ([motion design §5](motion-2-motion-design.md)).

## 2. O que fica como está

| Componente | Estado | Papel na 2.0 |
|---|---|---|
| `motion@1`: timeline declarativa, validador e player ([motion-schema.service.js](../../../../ui/server/services/motion-schema.service.js)) | Implementado e comprovado | Continua sendo o **formato de saída** do compilador. Recebe só emendas aditivas ao ADR-018 (ver §5) |
| Exportação headless: captura, fila e WebCodecs com mediabunny | Implementado e comprovado (35 s em 140,7 s) | Mesmo caminho. Ganha uma faixa de áudio (fase F4) |
| Contrato `video-scenes@1` e validador | Implementado e comprovado | Continua aceito para leitura. Um adaptador o converte para `@2` |
| Blocos (`video-blocks/`), registro e orçamento de trilhas | Implementado e comprovado | Viram **alvos com papéis**. A animação sai do bloco e passa para as receitas |
| Perfil de estilo e preset `editorial` | Implementado e comprovado | Ganha pisos tipográficos, zonas seguras, curvas e templates de layout |
| Voz SAPI, alinhamento por ordem e cache por hash | Implementado, não validado (qualidade por ouvido pendente) | Fica atrás de um adaptador `speak()`. Só é trocada depois do spike cego |
| Aprovação por hash do roteiro ([video-script.service.js:37](../../../../ui/server/services/video-script.service.js#L37)) | Parcialmente implementado (ver §6) | Preservada e estendida para uma cadeia de artefatos |
| Painel de motion legado (`motion-timeline-*.js`) | Implementado, não validado com vídeo gerado | Continua sendo o editor fino de trilhas. Ganha proteção contra sobrescrita (§7) |

## 3. Arquitetura em camadas

```mermaid
flowchart TD
  P[Pedido no chat] --> N[1 Narrativa<br/>video-script@2<br/>narração + intenção + texto de tela]
  N -->|aprovação A1: hash do roteiro| D[2 Direção<br/>intenção -> receitas, layout, estilo]
  D --> S[video-scenes@2]
  S --> C[3 Composição<br/>layout engine + expansor de receitas]
  C --> M[tela HTML + motion@1]
  M --> L[4 Lint de composição<br/>DOM headless: fonte, zona segura, foco, contraste]
  V[5 Voz<br/>speak adapter -> wav] --> AL[6 Alinhamento<br/>timing@1]
  AL --> C
  M --> PV[Prévia no player]
  L --> PV
  PV -->|aprovação A2: hash da composição| X[7 Áudio<br/>audio-mix@1: voz, sfx, música, ducking, LUFS]
  X --> E[8 Exportação<br/>vídeo + faixa de áudio]
  E -->|aprovação A3: hash do arquivo| OUT[MP4 aprovado]
  ADP[Adaptador @1 -> @2] --> S
```

| # | Camada | Responsabilidade | Novo ou existente |
|---|---|---|---|
| 1 | Narrativa | Roteiro com três textos separados: narração falada (gramatical), texto de tela (fragmentado) e nota de direção. Intenção por linha | Recomendação nova (estende `video-script@1`) |
| 2 | Direção | O agente escolhe a intenção (vocabulário fechado de 9) e, se quiser, a receita. O compilador preenche o padrão da intenção | Recomendação nova |
| 3 | Composição | Layout por **templates com slots** (foco, apoio, rótulo, fundo) sobre a grade 1080x1920 com zonas seguras. O expansor de receitas transforma papéis em trilhas e impõe a gramática de movimento | Parcialmente implementado (o compilador e o orçamento existem) |
| 4 | Lint | Regras L1 a L13 ([motion design §4.5](motion-2-motion-design.md)): 7 checadas na estrutura e 6 medidas no DOM headless | Recomendação nova |
| 5 | Voz | `speak(text, voice) -> wav` com motores plugáveis: SAPI hoje; Piper ou Kokoro se o spike aprovar; voz gravada; voz externa só com consentimento | Parcialmente implementado ([video-voice.service.js](../../../../ui/server/services/video-voice.service.js)) |
| 6 | Alinhamento | `timing@1` com duração do arquivo, pausas, início e fim da fala e palavras com a fonte da medida (whisper, forçado ou manual) | Parcialmente implementado |
| 7 | Áudio | Mixagem offline (Web Audio `OfflineAudioContext`) com ganho por faixa, ducking determinístico pelos tempos de fala, fades e LUFS | Recomendação nova |
| 8 | Exportação | Faixa de áudio AAC (MP4) ou Opus (WebM) pelo mediabunny, sem ffmpeg obrigatório | Planejado (30.09, a reescrever) |

## 4. Respostas às perguntas da missão

| # | Pergunta | Resposta |
|---|---|---|
| 1 | O que limita a qualidade visual? | Falta de intenção, de layout e de gramática de movimento, mais texto pequeno. O motor não é o gargalo (§1) |
| 2 | Novo contrato ou evoluir componentes? | Os dois, nesta ordem: ganhos rápidos sem contrato novo (fase F1) e depois `video-scenes@2` e `video-script@2` com adaptador de `@1`. O `motion@1` fica como saída, com emendas aditivas |
| 3 | Como ter movimento complexo sem JSON complicado? | O agente escreve **intenção, papéis e nomes de receita** (4 a 8 linhas por cena). O compilador expande em trilhas. Exemplo de 330 bytes que vira 4 trilhas em [motion design §3.5](motion-2-motion-design.md) |
| 4 | Como ter direção de arte guiada pela narrativa? | A intenção é aprovada junto com o roteiro (A1). Intenção e perfil de estilo escolhem template e receita. O lint barra repetição (mesma receita em 3 cenas seguidas) e falta de foco |
| 5 | Qual a melhor voz para pt-BR? | Ainda sem resposta objetiva. Primeiro, corrigir o texto falado (narração separada, normalização, SSML), que custa pouco. Depois, um spike cego entre SAPI, Piper (faber) e Kokoro, com a pessoa ouvindo. XTTS-v2 e F5-TTS ficam fora pela licença não comercial ([voz §2](motion-2-voice-audio.md)) |
| 6 | Como separar narração e legenda sem perder sincronia? | Cada texto de tela aponta um **intervalo de palavras da narração** (`span: [i, j]`). O tempo vem das palavras alinhadas da narração, então a legenda pode ser criativa sem dessincronizar |
| 7 | Qual alinhamento é mais preciso? | Desconhecido até existir verdade de campo. Marcar à mão 3 a 5 falas e comparar o atual (whisper com pareamento por ordem) contra o whisperX (BSD-2). O modelo MMS padrão é CC-BY-NC e o aeneas é AGPL: ficam fora |
| 8 | Qual tecnologia de render? | Manter CSS/DOM com `motion@1` e captura headless. A Remotion exige licença paga para empresas e quebra a regra de que o agente edita dados, não código |
| 9 | Como ter edição manual sem quebrar a geração? | Edição em dois níveis: (a) no documento de cenas (texto, duração, ordem, receita), que recompila; (b) ajuste fino de trilhas salvo como **overrides** por pid, reaplicados depois de cada recompilação (§7) |
| 10 | Qual a menor sequência com melhora perceptível? | F0, F1, F2 e F4-mínima do [plano](motion-2-implementation-plan.md): corrigir a aprovação, piso tipográfico com zonas seguras, permanência e saída nos blocos, narração separada e voz com efeitos no MP4. Depois, medir com o benchmark de 20 s |

## 5. Emendas ao ADR-018 (motion@1), todas aditivas

| Emenda | Motivo | Risco |
|---|---|---|
| Easings `linear(...)` e `steps(n)` | Spring aproximado e contagem numérica sem script | Baixo: um documento antigo continua válido |
| Novas propriedades: `letter-spacing`, `text-shadow`, `filter` (blur), `mask-position`, `background-position` | Revelações, brilho, desfoque de transição e paralaxe | Baixo |
| Teto de bytes: medir sem indentação (hoje `MAX_BYTES` vale 64 KB, [motion-store.service.js:13](../../../../ui/server/services/motion-store.service.js#L13)) e rever o teto de trilhas só para telas geradas | Com as receitas, um vídeo de 60 s passa das 200 trilhas e dos 64 KB | Médio: decidir com números da fase F3 |

Spring físico de verdade (com estado) **não** entra. Ele vira curvas `linear()` pré-calculadas pelo compilador, o que mantém o resultado determinístico.

## 6. Aprovação humana: cadeia de artefatos

Achado verificado: o hash cobre `[id, text]` das linhas do roteiro ([video-script.service.js:37](../../../../ui/server/services/video-script.service.js#L37)). Porém `approvalProblem` compara só os **ids e a ordem** das cenas ([video-script.service.js:109-119](../../../../ui/server/services/video-script.service.js#L109-L119)). E `video_scenes_patch` muda blocos e duração sem nova aprovação ([video-scenes-tools.service.js:89-100](../../../../ui/server/services/video-scenes-tools.service.js#L89-L100)). Hoje o agente consegue gravar texto diferente do aprovado. Correção em F0.

| Portão | Artefato | Hash ligado a | Quem aprova |
|---|---|---|---|
| A1 Roteiro | `video-script@2` | narração, texto de tela e intenção de cada linha | a pessoa, pela resposta no chat (mecanismo atual) |
| A2 Composição | `video-scenes@2` compilado e prévia | hash do documento de cenas mais o hash do roteiro A1 | a pessoa, depois de ver a prévia no player |
| A3 Render final | MP4 | sha256 do arquivo mais o hash A2 e o hash do `audio-mix@1` | a pessoa, depois de assistir |

Regras:
- O agente nunca tem ferramenta de aprovar.
- Qualquer mudança no artefato invalida o portão dele e os seguintes.
- O texto de tela precisa sair do texto aprovado, e a checagem compara isso (§2 dos [contratos](motion-2-contracts.md)).

## 7. Edição no Atelier

| Necessidade | Estado | Proposta |
|---|---|---|
| Player com play, pause e scrubbing | Implementado e comprovado no EP-24 | Reusar |
| Painel de trilhas e keyframes | Implementado (legado), não validado com vídeo gerado | Reusar como editor fino. Salvar edições como `overrides` por pid em arquivo próprio, reaplicados depois de recompilar. Hoje a próxima gravação de cenas apaga essas edições ([auditoria §4.9](motion-2-audit.md)) |
| Painel de cenas (lista, texto, duração, ordem, intenção) | Planejado (30.12) | Protótipo antes do código. Precisa de rotas HTTP para as cenas, que hoje só existem como ferramenta do agente |
| Regenerar uma cena | Recomendação nova | Ferramenta `video_scene_regenerate(id)`: reabre só a cena, mantém A1 e invalida A2 |
| Controle de áudio (volumes, música) | Recomendação nova | Campos do `audio-mix@1` no painel de cenas |

## 8. Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Teto de trilhas e bytes do `motion@1` | Vídeos ricos não compilam | Contar antes de expandir. Emenda com números da F3 |
| Voz só no Windows | Linux sem voz | Adaptador `speak()`. Piper roda em Linux e Windows |
| Qualidade de voz depende de ouvido humano | O agente não consegue julgar | Spike cego com a pessoa. Nenhuma troca sem esse resultado |
| Exportação a cerca de 4x o tempo real | 60 s a 60 fps levam perto de 8 min (extrapolação) | 30 fps como padrão no vídeo gerado. Medir na F4 |
| Trabalho sem commit no worktree (30.05 a 30.08) | Perda ou conflito | Commit em F0 |
| Benchmark com limiares inventados | Aceite arbitrário | Calibrar os limiares na primeira rodada (B0 com o motor atual) |
