# Motion 2: voz, narrativa e áudio do vídeo gerado

Análise (sem código alterado) após o parecer do PO: voz robótica (SAPI "Microsoft Maria Desktop"), narração pouco natural e com problemas de gramática, sem música nem mix. Pesquisa web em 2026-12-03, só em páginas públicas; nada do repositório foi enviado a serviços externos. Nada foi instalado nem baixado.

Rótulos usados em todos os itens: **Implementado e comprovado**, **Implementado, não validado**, **Parcialmente implementado**, **Planejado**, **Recomendação nova**.

Premissas de distribuição: repositório aberto e auto-hospedado, chaves próprias do usuário, execução local, Linux desejável. Máquina de referência: Windows 11, GPU AMD integrada (sem CUDA), 14,8 GB de RAM, Python 3.15 mais venv isolada 3.12 do faster-whisper, ffmpeg presente mas opcional pela [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md).

## 0. Estado atual em uma tabela

| Peça | Onde | Situação |
|---|---|---|
| Voz local SAPI atrás de `Voice.speak(text, outFile)` | [video-voice.service.js:33-53](../../../../ui/server/services/video-voice.service.js) | Implementado e comprovado (voz gerada, 25,5 s em 1,8 s, [ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md)). Naturalidade: rejeitada pelo PO depois da ADR |
| Só Windows (`voice_unavailable` nas demais plataformas) | [video-voice.service.js:44](../../../../ui/server/services/video-voice.service.js) | Implementado e comprovado (limitação) |
| Alinhamento por ordem (edição de distância) entre palavras do roteiro e do Whisper | [video-words-align.service.js:75-98](../../../../ui/server/services/video-words-align.service.js) | Implementado e comprovado (testes de unidade; erro -170..+200 ms contra energia, [resumo](../resumo-para-revisao.md)) |
| Medição de início e fim da fala por energia (10 ms, limiares 12% e 5%) | [video-audio-onset.service.js:145-162](../../../../ui/server/services/video-audio-onset.service.js) | Implementado e comprovado (primeira palavra a 9 ms, [sync-real.json](../audio-spike/sync-real.json)) |
| Duração da cena = fala + 300 ms; `wordTimes` na legenda; cache por hash | [video-scenes-timing.service.js:20,70-85,112-133](../../../../ui/server/services/video-scenes-timing.service.js) | Implementado e comprovado |
| Efeitos sintetizados (click, pop, whoosh, typing, stamp) | [audio-fx.js:184-190](../../../../tools/video-spike/audio-fx.js) | Implementado, não validado (spike; o PO aceitou a qualidade no MVP, mas não há serviço nem mix) |
| Cues `sfx[{t,cue}]` no esquema | [video-scenes-schema.service.js:88-99](../../../../ui/server/services/video-scenes-schema.service.js) | Parcialmente implementado (validados e guardados, nunca tocados) |
| Exportador de vídeo sem trilha de áudio | [motion-export-encoder.browser.js:46-50](../../../../ui/server/services/motion-export-encoder.browser.js) | Implementado e comprovado (só vídeo); mix em MP4: Planejado (30.09) |
| Música | [ADR-024, decisão 5](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md) | Planejado (adiada) |

Achado de desempenho: 86 s para 8 cenas (voz + Whisper `small`, 0,57x da duração da fala) é aceitável por causa do cache por hash, mas o Whisper existe só para achar tempos de um texto que já conhecemos (ver seção 3).

---

## 1. Narrative Engine

### 1.1 Como está representado hoje

| Conceito | Representação | Evidência | Situação |
|---|---|---|---|
| Roteiro | `video-script@1`: lista `{id, text}` por cena, estado `awaiting_approval/approved`, hash das linhas | [video-script.service.js:59-76](../../../../ui/server/services/video-script.service.js) | Implementado e comprovado |
| Aprovação | Só pela resposta da pessoa, ligada ao hash | [video-script.service.js:82-103](../../../../ui/server/services/video-script.service.js) | Implementado e comprovado |
| Texto da tela | `props.text` do bloco `kinetic-caption`, até 120 caracteres, texto puro | [video-scenes-schema.service.js:18,43-49](../../../../ui/server/services/video-scenes-schema.service.js) | Implementado e comprovado |
| Narração (texto falado) | **Não existe campo próprio**: `captionOf` pega o primeiro `kinetic-caption` e fala exatamente o `props.text` | [video-scenes-timing.service.js:26-29,120](../../../../ui/server/services/video-scenes-timing.service.js) | Implementado e comprovado (e é a causa do problema) |
| Tempo por palavra | `props.wordTimes`: um início por palavra do texto da legenda, máx. 30 | [video-scenes-timing.service.js:123](../../../../ui/server/services/video-scenes-timing.service.js), [schema:20,84](../../../../ui/server/services/video-scenes-schema.service.js) | Implementado e comprovado |
| Direção visual | `background`, `blocks[].type`, `accentWords`, `sfx`; não há campo de nota livre para o agente | [schema:101-120](../../../../ui/server/services/video-scenes-schema.service.js) | Parcialmente implementado |
| Ferramentas do agente | `video_scenes_propose` recebe `text: "o que a cena diz, até 120 caracteres"` | [video-scenes-tools.service.js:31](../../../../ui/server/services/video-scenes-tools.service.js) | Implementado e comprovado |

Consequência: narração e legenda são **o mesmo texto**. Um texto bom para ler em 120 caracteres na tela (telegráfico, "1 vídeo por dia", "Comenta máquina") é um péssimo texto para falar (sem conectivos, sem pontuação de prosódia, com números e siglas). A voz lê a legenda; por isso a fala soa truncada e "errada" mesmo quando o motor é bom. Parte da percepção de "voz robótica" provavelmente é texto-de-legenda lido por TTS. Isto é uma hipótese a medir na comparação cega (seção 2.4), não um fato comprovado.

### 1.2 Proposta: três camadas separadas ([Recomendação nova])

Estender o roteiro (`video-script@2`) e a cena (`video-scenes@2`, retrocompatível) com:

| Camada | Campo | Regras | Quem escreve |
|---|---|---|---|
| Narração | `narration.text` (por cena) | Frases completas em pt-BR falado, até ~220 caracteres (a fala de 120 caracteres hoje dura 4 a 6 s; teto de cena é 10 s, [schema:14](../../../../ui/server/services/video-scenes-schema.service.js)); sem marcação; números por extenso opcional (seção 1.4) | Agente, aprovada pela pessoa |
| Texto na tela | `screen[]`: fragmentos `{text, span:[wStart,wEnd]}` | Fragmentação criativa livre (palavra-chave, chip, número); cada fragmento aponta para um intervalo de palavras da narração | Agente |
| Direção visual | `direction` (texto curto, não renderizado), mais `background`, `blocks`, `sfx` | Notas para o agente e para revisão humana; nunca falada nem desenhada | Agente |

Sincronia mantida: o alinhamento (seção 3) produz tempos por palavra da **narração**; cada fragmento de tela herda `start = word[wStart].start`, `end = word[wEnd].end`. O `wordTimes` atual vira derivado (uma lista de inícios dos fragmentos), então os blocos existentes não mudam de contrato. Um fragmento sem `span` fica ancorado ao início da cena (comportamento atual como fallback).

Mudanças pequenas e localizadas:
- `captionOf` em [video-scenes-timing.service.js:26](../../../../ui/server/services/video-scenes-timing.service.js) passa a preferir `scene.narration.text` e cair para o `kinetic-caption` (compatibilidade).
- O hash de cache em [video-scenes-timing.service.js:32](../../../../ui/server/services/video-scenes-timing.service.js) já inclui voz+motor+texto: trocar a narração invalida só a cena alterada. Manter.
- A aprovação ([video-script.service.js:37](../../../../ui/server/services/video-script.service.js)) passa a hashear `[id, narration, screen]`: a pessoa aprova o que será **dito** e o que será **escrito**.
- `plainTextProblem` ([schema:44](../../../../ui/server/services/video-scenes-schema.service.js)) continua valendo; o limite de 120 caracteres fica para o texto de tela, não para a narração.

Critério de aceite da camada: um roteiro com narração de 2 frases e 3 fragmentos de tela gera `wordTimes` coerentes (início do fragmento dentro de ±150 ms da palavra-âncora, medida do item 3.4).

### 1.3 Gramática e naturalidade: verificações viáveis

| Verificação | O que pega | Custo e dependência | Situação |
|---|---|---|---|
| Passe de revisão por LLM com checklist pt-BR (concordância, regência, crase, colocação pronominal brasileira, "a gente/nós", gerúndio excessivo, repetição, frases > 20 palavras, termos em inglês sem pronúncia, números e siglas) | Naturalidade e erros que regra não vê | Uma chamada ao LLM que o usuário já configurou; sem dependência nova; o texto da narração já passa pelo agente | Recomendação nova |
| Regras determinísticas locais (sem LLM): tamanho da frase, palavras desconhecidas para o TTS, números/siglas não normalizados, dupla pontuação, caracteres estranhos | Problemas de prosódia previsíveis | Código puro em Node, testável | Recomendação nova |
| LanguageTool local (servidor HTTP) | Ortografia e gramática de regras, pt-BR | Licença do núcleo LGPL 2.1 ou superior; exige Java 17; clone raso < 60 MiB de download e < 200 MiB em disco, pacote completo muito maior; pt-BR não confirmado na página do repositório, verificar na lista de idiomas antes de adotar. Fonte: https://github.com/languagetool-org/languagetool | Recomendação nova (dependência opcional; só se a pessoa aceitar Java) |
| Leitura em voz alta e conferência pela pessoa antes da aprovação | Tudo | Já existe a etapa de aprovação | Parcialmente implementado (aprova texto, não ouve) |

Recomendação: começar pelo checklist de LLM mais as regras locais (zero dependência). LanguageTool fica como extra opcional documentado, não requisito. O LLM revisor deve devolver **lista de achados** (trecho, regra, sugestão) e a pessoa decide; não reescrever em silêncio, para não violar a aprovação ligada ao hash.

### 1.4 Normalização para a voz SAPI agora (sem trocar de motor)

Hoje [video-voice.service.js:29](../../../../ui/server/services/video-voice.service.js) usa `Speak(texto)` (texto simples). Melhorias de baixo risco, todas aplicáveis antes do `speak`:

| Técnica | Exemplo | Efeito esperado | Situação |
|---|---|---|---|
| Números por extenso | "60 s" para "sessenta segundos"; "2026" para "dois mil e vinte e seis" | Evita leitura errada de dígitos | Recomendação nova |
| Siglas e abreviações | "IA" para "i a"; "PO" para "pê ó"; "p/" para "para" | Pronúncia correta | Recomendação nova |
| Pontuação como prosódia | Vírgula após cada oração, ponto em pausa longa, evitar "..." e travessão | SAPI respeita vírgula e ponto como pausas | Recomendação nova |
| `SpeakSsml` com `<break time>`, `<prosody rate>`, `<say-as>` | pausa de 250 ms entre frases | System.Speech.Synthesis aceita SSML (`SpeakSsml`); suporte a elementos varia por voz e deve ser testado na Maria Desktop | Recomendação nova (testar elemento a elemento) |
| Dicionário de pronúncia próprio (substituição de palavra por grafia fonética) | "Voltlab" para "vólt lab" | Nomes próprios e termos em inglês | Recomendação nova |

Cuidado: o alinhamento por ordem ([video-words-align.service.js:68](../../../../ui/server/services/video-words-align.service.js)) compara o texto **falado** com a transcrição. Se a normalização trocar "60" por "sessenta", o texto de alinhamento deve ser o **normalizado** (a legenda mantém o original). Isso reforça a separação narração/tela da seção 1.2.

Limite honesto: normalização melhora erros de leitura, não a timbre sintético. Para "natural" é preciso trocar de motor (seção 2).

---

## 2. Voice Engine

### 2.1 Tabela comparativa

Naturalidade: **somente evidência pública**, sem audição própria (o agente não ouve áudio). Marcar "não medido" onde faltar fonte. Resultados de arenas e papers não foram consultados nesta rodada; a coluna é uma hipótese a validar na seção 2.4.

| Opção | Naturalidade (público) | Prosódia | Qualidade pt-BR | Velocidade em CPU | Recursos | Licença código | Licença modelo/voz | Dependências | Privacidade | Win / Linux |
|---|---|---|---|---|---|---|---|---|---|---|
| SAPI Maria Desktop (atual) | Baixa, confirmada pelo PO | Fraca; SSML limitado | Nativa pt-BR, inteligível (43/49 palavras reconhecidas, [ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md)) | 0,07x (1,8 s para 25,5 s) | Mínimos | Componente do sistema | Componente do sistema, não redistribuível | Nenhuma | Local | Só Windows |
| Piper (voz `pt_BR/faber/medium`) | Não medido. Modelos VITS pequenos costumam soar melhor que SAPI; a confirmar | Média; sem SSML; `length_scale` global | Existe uma voz pt-BR (faber); pasta de 63,3 MB | Esperado mais rápido que tempo real em CPU (não medido aqui) | Dezenas de MB, sem GPU | Pacote atual `piper-tts`: GPL-3.0 (repo OHF-Voice/piper1-gpl, procurando mantenedores). Versão antiga do projeto era MIT | Repositório de vozes marcado MIT, porém a página avisa "uso pessoal e pesquisa" e que cada voz tem `MODEL_CARD` próprio; **a licença do faber precisa ser lida** | `pip install piper-tts` (Python) ou binário | Local | Ambos |
| Kokoro-82M | Divulgado como bom para o tamanho; não medido | Média | Vozes pt-BR existem: `pf_dora`, `pm_alex`, `pm_santa` (VOICES.md, sem nota de qualidade); modelo é centrado em inglês | Esperado em tempo real em CPU (não medido) | 82 M parâmetros | Apache-2.0 (pesos) | Apache-2.0 | Python, espeak-ng para fonemas | Local | Ambos |
| Coqui XTTS-v2 | Alta na literatura de clonagem; não medido | Boa | pt suportado (17 idiomas) | Lento em CPU, quase tempo real só com GPU | Modelo grande (GB) | Não verificada hoje | **CPML: não comercial**. Página oficial do HF: "Coqui Public Model License"; a página coqui.ai/cpml retornou 404 hoje. Tratar como proibido para uso comercial até leitura do texto | Python, PyTorch | Local | Ambos |
| F5-TTS e afinações pt-BR | Alta em demos; não medido | Boa | Modelos base são zh/en; pt-BR depende de afinação comunitária não verificada | Lento em CPU | PyTorch, GPU desejável | MIT | Modelos oficiais CC-BY-NC (por causa do dataset Emilia). Afinações herdam dúvida | Python, PyTorch | Local | Ambos |
| Edge / Azure Speech neural | Alta, vozes pt-BR neurais (Francisca, Antonio); não medido por mim | Alta, SSML completo | Excelente | Rede | Nenhum local | Serviço | Termos do serviço Azure; uso do endpoint do Edge sem contrato é não oficial | Chave Azure (pago acima da cota gratuita) | **Texto sai da máquina**, exige consentimento | Ambos |
| ElevenLabs / OpenAI TTS | Alta, referência de mercado; não medido por mim | Alta | Boa | Rede | Nenhum local | Serviço | Termos do provedor, uso comercial conforme plano | Chave do usuário, pago | **Texto sai da máquina**, consentimento | Ambos |
| Voz gravada pela pessoa | Natural por definição | Real | Real | Sem síntese | Microfone | Não se aplica | Autorização da pessoa registrada | Gravação | Local | Ambos |

Fontes consultadas hoje: https://huggingface.co/rhasspy/piper-voices/tree/main/pt/pt_BR/faber, https://github.com/OHF-Voice/piper1-gpl, https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/VOICES.md, https://huggingface.co/hexgrad/Kokoro-82M, https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md, https://huggingface.co/coqui/XTTS-v2, https://github.com/SWivid/F5-TTS. Preços, cotas e termos de Azure, ElevenLabs e OpenAI **não foram verificados**; checar nas páginas oficiais antes de qualquer decisão.

Pendências de verificação de licença (não resolvidas hoje): o `MODEL_CARD` do faber retornou 404 pelo caminho tentado; o texto do CPML não foi lido; a licença de código do XTTS-v2 não foi confirmada. Não assumir nada disso.

### 2.2 Leitura da tabela

- **Piper com voz pt-BR** é o primeiro candidato local: leve, sem GPU, funciona em Linux. Riscos: licença GPL-3.0 do pacote (usar como **processo externo opcional**, não embutir no repositório) e licença da voz (ler o `MODEL_CARD`).
- **Kokoro** tem licença limpa (Apache-2.0) e vozes pt-BR, o que o torna o segundo candidato; a qualidade em pt-BR é pouco documentada (a página não dá nota), então só a audição decide.
- **XTTS-v2 e F5-TTS** ficam fora do caminho padrão: licenças não comerciais nos modelos e custo de CPU. Só entram se a pessoa decidir que o repositório é estritamente não comercial.
- **Serviços externos** dão o melhor resultado provável, mas quebram o princípio "nada sai da máquina sem consentimento" e exigem chave; devem ser **opcionais**, com consentimento explícito e a chave no cofre de segredos existente (a [ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md) já define esse caminho).
- **Voz gravada** é o teto de naturalidade e já cabe no mesmo pipeline (a ADR-024 decisão 2).

### 2.3 Adaptador plugável ([Recomendação nova]; base existente)

`Voice` já é `{ id, speak(text, outFile) }` ([video-voice.service.js:33-34](../../../../ui/server/services/video-voice.service.js)), mas `createVoice` só devolve SAPI. Evolução mínima:

| Item | Proposta |
|---|---|
| Contrato | `speak(text, voice) -> wav` (16 kHz mono 16-bit é o que o Whisper lê hoje; manter e guardar também uma versão 24/44,1 kHz para o mix, ver seção 4) |
| Registro | `createVoice(id)` com `sapi`, `piper`, `kokoro`, `external:<provedor>`, `recorded` |
| Capacidades | Cada voz declara: `offline`, `ssml`, `needsConsent`, `licence`, `platforms` |
| Cache | Já é por hash de voz+motor+texto ([timing:32](../../../../ui/server/services/video-scenes-timing.service.js)); acrescentar a versão do normalizador no hash |
| Erros | Reaproveitar `VoiceError` (`voice_unavailable`, `voice_failed`) |
| Licença da voz | Campo obrigatório no registro e exibido na UI |

### 2.4 Spike de comparação objetiva antes de trocar o SAPI ([Recomendação nova])

1. Texto de teste fixo (o da ADR-024 mais um com números, siglas e frase longa), nas vozes SAPI, Piper pt-BR e Kokoro pt-BR; as externas só com consentimento.
2. **Audição cega pela pessoa**: arquivos renomeados A, B, C, ordem sorteada; nota 1 a 5 em naturalidade, clareza e vontade de publicar; pergunta aberta "o que soa errado".
3. **Métricas objetivas**: tempo de síntese por segundo de fala, taxa de erro de palavra (WER) do Whisper contra o texto, memória de pico, tamanho em disco, pausas médias entre frases, loudness de cada saída.
4. Resultado em tabela no mesmo `audio-spike/`, com a licença de cada voz copiada da fonte.
5. A troca do padrão só ocorre se a voz vencedora tiver nota maior que SAPI em audição cega **e** licença compatível **e** instalação aceita pela pessoa.

Importante: o WER mede inteligibilidade, não naturalidade (já dito na [ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md)); decide a audição.

---

## 3. Audio Alignment

### 3.1 Como funciona hoje

Fluxo: `voice.speak` gera WAV, o Whisper `small` (faster-whisper, venv isolada) transcreve com `vad: true`, `alignWords` pareia por ordem, `snapToAudio` ajusta o início da primeira palavra (limite 400 ms) e o fim da fala ([timing:57-61,79-82](../../../../ui/server/services/video-scenes-timing.service.js)). Resultado medido: erro -170..+200 ms por palavra contra energia, primeira palavra a 9 ms, fim da fala corrigido porque a transcrição marcava 120 ms cedo ([resumo](../resumo-para-revisao.md), [sync-real.json](../audio-spike/sync-real.json)). Situação: Implementado e comprovado, precisão por palavra Implementado, não validado (não existe referência manual, o "erro" é contra energia, que não separa palavras coladas, [onset:3-5](../../../../ui/server/services/video-audio-onset.service.js)).

Problemas estruturais:
- O Whisper **reconhece** (pode errar palavras, 43/49 certas) e depois a edição de distância corrige a ordem; quando uma palavra é errada, o tempo é emprestado do vizinho ou interpolado ([align:91-113](../../../../ui/server/services/video-words-align.service.js)).
- Os timestamps de palavra do Whisper vêm da atenção cruzada, conhecidos por imprecisão de 100 a 200 ms.
- Custo: 0,57x de tempo real e uma venv Python só para isso.

### 3.2 Alternativas com texto conhecido (forced alignment)

| Método | Como | Licença (verificada hoje) | Dependências | pt-BR | Encaixe | Situação |
|---|---|---|---|---|---|---|
| Whisper + ordem (atual) | ASR e pareamento | faster-whisper (venv já existente) | Python 3.12 | Sim | Já em produção | Implementado e comprovado |
| whisperX (wav2vec2 por idioma) | Whisper mais alinhamento fonético por palavra; palavras com caracteres fora do dicionário (ex.: "2014.") ficam sem tempo | BSD-2-Clause (código); modelos de alinhamento por idioma do Hugging Face, licença de cada um a verificar; diarização usa modelo com aceite de termos, **não usar** | PyTorch, faster-whisper; GPU opcional | README não lista pt explicitamente; checar `DEFAULT_ALIGN_MODELS_HF` | Troca natural: já temos faster-whisper | Recomendação nova |
| ctc-forced-aligner (MMS) | Alinha **texto conhecido** com CTC, sem transcrever | BSD-2-Clause; **modelo padrão `mms-300m-1130-forced-aligner` é CC-BY-NC 4.0**, README manda usar outro para uso comercial | PyTorch, ffmpeg obrigatório; ~1130 idiomas | Sim (MMS) | Melhor encaixe conceitual (texto conhecido), mas o modelo padrão é não comercial | Recomendação nova (bloqueada pela licença do modelo) |
| torchaudio `MMS_FA` | Mesmo princípio, API do PyTorch | Licença do pacote e dos pesos **não verificada hoje** | PyTorch | Sim (MMS) | Verificar licença dos pesos antes | Recomendação nova (licença pendente) |
| Montreal Forced Aligner | Kaldi, modelos acústicos e dicionário por idioma | **Não verificada** (a página consultada não trouxe) | Conda, instalação pesada | Há modelos pt, disponibilidade e licença a conferir | Exatidão alta, instalação cara | Recomendação nova (descartar para MVP) |
| aeneas | DTW sobre TTS interno | AGPL-3.0 | Python 2.7/3.5+, espeak e ffmpeg; último release 1.7.3 de 2017; **não foi feito para palavra** (o próprio README diz) | espeak-ng | Antigo, pouco preciso por palavra, AGPL | Não recomendado |
| Eventos do próprio TTS | Marcas de palavra do sintetizador | Local | Nenhuma | Sim | Rejeitado: incompletos e fora de passo ([ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md)) | Implementado e comprovado (como descarte) |
| Piper emitindo duração de fonemas | A API Python pública não documenta fonemas, durações nem timestamps; só `length_scale` global e chunks de áudio | MIT/GPL conforme versão | Piper | Voz pt-BR | O modelo VITS calcula durações internamente, mas **não há saída documentada**; exigiria alterar o código do Piper (GPL) | Recomendação nova (investigar no spike; não contar com isso) |

Fontes: https://github.com/m-bain/whisperX, https://github.com/MahmoudAshraf97/ctc-forced-aligner, https://github.com/readbeyond/aeneas, https://montreal-forced-aligner.readthedocs.io/, https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/API_PYTHON.md.

### 3.3 Recomendação de caminho

1. **Curto prazo:** manter Whisper + ordem (já funciona) e **apenas medir direito** (3.4) para saber o erro real. A mudança de voz (Piper/Kokoro) não altera o alinhador.
2. **Experimento seguinte:** comparar, no mesmo spike, Whisper+ordem contra um forced aligner por CTC com modelo de licença permissiva (whisperX com wav2vec2 pt, ou MMS_FA se os pesos permitirem). Só trocar se o erro mediano cair de forma mensurável (alvo: p95 do erro < 100 ms contra marcação manual) e o custo de dependência for aceito. Dependência nova de PyTorch, mesmo na venv existente, precisa de decisão da pessoa (seção 5).
3. **Evitar** aeneas e MFA no MVP.

### 3.4 Medição correta ([Recomendação nova])

Hoje `speechMs` junta tudo: duração do arquivo, pausas, início e fim da fala e tempos de palavra. Separar em campos distintos no JSON de cache e no relatório:

| Medida | Definição | Como obter |
|---|---|---|
| `fileMs` | Duração total do WAV | Cabeçalho do WAV |
| `leadSilenceMs` / `tailSilenceMs` | Silêncio antes e depois da fala | Energia ([onset:145-162](../../../../ui/server/services/video-audio-onset.service.js)) |
| `speechStartMs` / `speechEndMs` | Início e fim reais da fala | Energia, mais o alinhador |
| `pauses[]` | Silêncios internos > 150 ms | Energia por janela de 10 ms |
| `words[].startMs/endMs` | Tempo por palavra | Alinhador |
| `source` por palavra | `match`, `substitute`, `interpolated` | Já existe ([align:94](../../../../ui/server/services/video-words-align.service.js)) |

Referência: **marcação manual** de 3 a 5 falas de 10 a 20 palavras pela pessoa (ou por quem ouve), feita numa tela de forma de onda; o erro por palavra passa a ser contra a verdade manual, não contra energia.

### 3.5 UI de correção manual ([Recomendação nova])

Tela simples por cena: forma de onda (Web Audio no navegador), marcadores por palavra arrastáveis, botão de tocar o trecho, e "palavras interpoladas" destacadas em cor (são as de menor confiança). A edição grava `wordTimes` corrigido e marca `source: "manual"`, que o cache não sobrescreve ao regerar a mesma narração. O mesmo painel gera a verdade-terra do item 3.4.

---

## 4. Audio Production Engine

### 4.1 Requisitos

Faixas: voz, efeitos (`sfx` por `t` da cena), música. Por faixa: volume e fade. Mix: ducking da música sob a voz, normalização de loudness (alvo -16 LUFS integrado ±1, o mesmo do verificador da EP-27 em `video-check-rules.service.js`), pico verdadeiro <= -1 dBTP, sincronia pela linha do tempo das cenas ([schema:88-99](../../../../ui/server/services/video-scenes-schema.service.js), [timing:121-123](../../../../ui/server/services/video-scenes-timing.service.js)). Situação do conjunto: Planejado (30.09).

### 4.2 Duas rotas

| Critério | Chrome headless: Web Audio `OfflineAudioContext` + mediabunny | ffmpeg: `amix`, `sidechaincompress`, `loudnorm` |
|---|---|---|
| Dependência nova | Nenhuma (Chrome e mediabunny já usados, [encoder:5,46-50](../../../../ui/server/services/motion-export-encoder.browser.js)) | Binário externo; **opcional pela [ADR-018](../../../harness-evolution/03-decisions/ADR-018-motion-timeline-format.md)** |
| Encode do áudio | mediabunny 1.65.2 expõe `AudioBufferSource`/`AudioSampleSource`, AAC e Opus, `canEncodeAudio` (dado informado, verificar no spike) | `-c:a aac` ou libopus, praticamente garantido |
| Ducking | `GainNode` com automação calculada a partir dos tempos de fala (conhecemos exatamente onde a voz está, via `words[]`): ducking **determinístico**, sem detector | `sidechaincompress` (detector por nível) |
| Loudness | Sem LUFS nativo: medir em JS (filtro K-weighting e janelas de 400 ms; algoritmo da ITU-R BS.1770) e aplicar ganho; implementação própria a testar | `loudnorm` de dois passos pronto e padrão de mercado |
| Reprodutibilidade | Mesmo grafo e mesmos dados dão o mesmo resultado; testável com amostras | Versões de ffmpeg diferem |
| Pré-escuta na UI | O mesmo grafo roda ao vivo no navegador (`AudioContext`), sem exportar | Exige renderizar para ouvir |
| Multiplataforma | Onde houver Chrome ou Edge | Onde houver ffmpeg instalado |
| Esforço | Maior (LUFS próprio, testes) | Menor (comandos prontos) |
| Codecs | Dependem do `canEncodeAudio` do Chrome instalado (AAC pode faltar em builds sem proprietários) | Controle total |

### 4.3 Recomendação

**Rota principal: Web Audio offline + mediabunny**, por três razões: nenhuma dependência nova (coerente com a ADR-018), o ducking é determinístico porque a voz é gerada por nós e seus tempos são conhecidos, e a **mesma função de mix** serve de pré-escuta na UI e de exportação. **ffmpeg como fallback opcional**, ativado só quando `canEncodeAudio` falhar ou quando se preferir `loudnorm`; isso exige apenas justificar com o resultado do spike, mantendo a ADR-018 válida. Situação: Recomendação nova.

Desenho:
- Entrada: `scenes` com offsets acumulados, `words[]`, `sfx[]`, lista de música.
- Sample rate de trabalho 44,1 kHz (os efeitos já são 44,1 kHz, [audio-fx.js:174](../../../../tools/video-spike/audio-fx.js); a voz atual é 16 kHz e será reamostrada pelo `OfflineAudioContext`, o que **limita a qualidade percebida**: guardar a voz também em 24 kHz ou mais quando o motor permitir).
- Ordem: fade de entrada/saída por faixa, ganho por faixa, ducking da música (-12 a -18 dB sob a voz, ataque 50 ms, soltura 300 ms), soma, normalização de loudness com medição própria, limitador no teto.
- Saída: `AudioBuffer` -> `AudioBufferSource` -> `addAudioTrack` no mesmo `Output` MP4.

Critérios de aceite: MP4 final com trilha AAC (ou Opus em WebM) que toca no VLC e no navegador; duração da trilha igual à do vídeo ±1 quadro; loudness integrado entre -15 e -13 LUFS medido por uma ferramenta independente (ffmpeg local do desenvolvedor só como conferência); voz audível durante música (diferença de nível >= 12 dB).

### 4.4 Fontes de música com licença clara (sem baixar nada)

| Opção | Licença | Observações | Situação |
|---|---|---|---|
| Música gerada localmente (síntese em Node: pad, batida simples, arpejo, como os efeitos de [audio-fx.js](../../../../tools/video-spike/audio-fx.js)) | Nenhuma de terceiros | Controle total, qualidade limitada, repetível | Recomendação nova (primeiro passo) |
| Freesound, itens marcados **CC0** | CC0: pode usar sem atribuição (https://freesound.org/help/faq/) | Filtrar por licença **por arquivo**; CC BY exige crédito; **CC BY-NC é incompatível** com produto comercial | Recomendação nova |
| Pixabay Music | Licença própria do Pixabay: uso gratuito, sem atribuição obrigatória, não revender sem esforço criativo; o resumo não trata de apps nem de música específica, o texto completo em pixabay.com/service/terms/ é o que vale (https://pixabay.com/service/license-summary/) | Não redistribuir arquivo dentro do repositório aberto; o usuário baixa o dele | Recomendação nova (com cautela) |
| Outras bibliotecas (Musopen, incompetech): **licença não verificada hoje**, conferir na fonte antes de listar | A conferir | Não verificadas | Recomendação nova (pendente) |
| Música do próprio usuário (importada, `context/`) | Responsabilidade do usuário | O produto só mixa; não distribui | Recomendação nova |

Regra: **nenhuma faixa de terceiros no repositório aberto**. Ou geração local, ou arquivo do usuário, ou link com licença copiada na ADR, como a [ADR-024](../../../harness-evolution/03-decisions/ADR-024-audio-for-generated-video.md) já exige para efeitos.

---

## 5. Riscos e decisões que precisam da pessoa

| # | Decisão ou risco | Opções | Impacto |
|---|---|---|---|
| D1 | Aceitar uma dependência nova de motor de voz (Piper ou Kokoro, via Python/processo externo) | Aceitar em venv isolada, como o faster-whisper / manter só SAPI e investir em texto | Define se o "robótico" tem solução local |
| D2 | Licença do **repositório** (comercial ou não) | Se comercial: excluir XTTS-v2, F5-TTS oficial e o modelo MMS padrão (CC-BY-NC) | Reduz o leque de vozes e alinhadores |
| D3 | Piper é GPL-3.0 (pacote atual) e a voz pt-BR tem `MODEL_CARD` próprio | Rodar como processo externo opcional e instalado pelo usuário | Evita contaminar o repositório; a licença do faber precisa ser lida e confirmada |
| D4 | Voz externa (Azure, ElevenLabs, OpenAI) | Oferecer como opcional, com consentimento explícito por projeto, chave do usuário no cofre | Melhor naturalidade provável; texto sai da máquina; custo por minuto |
| D5 | Voz gravada pela pessoa | Registrar autorização por escrito da pessoa gravada | Teto de qualidade |
| D6 | Fonte de música | Gerada localmente / CC0 / arquivo do usuário | Define esforço e risco jurídico |
| D7 | Troca do alinhador | Manter Whisper+ordem / whisperX / CTC com modelo permissivo (PyTorch) | PyTorch é pesado; ganho só medido após marcação manual |
| D8 | Separação narração e tela no esquema (`@2`) | Aceitar mudança de contrato retrocompatível | Altera aprovação, ferramentas do agente e blocos |
| D9 | Java para LanguageTool | Não instalar no MVP | Dependência opcional |
| D10 | Quem faz a audição cega e a marcação manual | A própria pessoa (o agente não ouve áudio) | **Bloqueia** qualquer conclusão de naturalidade |
| R1 | Reamostragem de 16 kHz para 44,1 kHz no mix | Guardar saída do TTS em taxa maior | Qualidade percebida |
| R2 | AAC indisponível no Chrome local | Fallback Opus/WebM ou ffmpeg opcional | Compatibilidade do MP4 |
| R3 | Piper e Kokoro dependem de Python 3.12 ou menor; Python 3.15 da máquina pode não ter rodas | Venv isolada com 3.12, como a do Whisper | Instalação |
| R4 | Número de itens "não medido" nesta análise | Todas as notas de naturalidade e velocidade externas são hipótese | Não decidir sem o spike |

---

## 6. Sequência mínima recomendada

Cada passo é pequeno, independente e tem critério de aceite.

| Passo | O quê | Aceite | Rótulo |
|---|---|---|---|
| 1 | Normalizador de texto falado (números, siglas, pontuação) com testes, aplicado só ao texto enviado ao SAPI e ao alinhador | Testes cobrindo 20 casos; o texto da legenda não muda; hash de cache inclui a versão do normalizador | Recomendação nova |
| 2 | Teste de `SpeakSsml` na Maria Desktop: `break`, `prosody`, `say-as` | Tabela de quais elementos mudam o áudio (medido por duração e pausas) | Recomendação nova |
| 3 | Campos `narration` e `screen[]` com fallback ao `kinetic-caption`; roteiro aprovado hasheia ambos | Vídeo antigo continua válido; novo roteiro com narração distinta tem `wordTimes` coerentes | Recomendação nova |
| 4 | Passe de revisão por LLM com checklist pt-BR e regras locais; devolve achados, não reescreve | Em 10 narrações com erros plantados, pega pelo menos 8; nenhuma alteração sem aprovação | Recomendação nova |
| 5 | Medição separada (`fileMs`, silêncios, pausas, início e fim) mais marcação manual de 3 a 5 falas | Relatório com erro por palavra contra a verdade manual (mediana e p95) | Recomendação nova |
| 6 | Interface `speak(text, voice) -> wav` com registro de vozes e metadados de licença | SAPI continua passando nos testes atuais; voz fantasma de teste provada | Parcialmente implementado (base em [video-voice.service.js](../../../../ui/server/services/video-voice.service.js)) |
| 7 | Spike de vozes: SAPI, Piper pt-BR, Kokoro pt-BR; audição cega e métricas | Tabela de notas e métricas; licenças copiadas da fonte; decisão da pessoa | Recomendação nova |
| 8 | Mix offline: voz + efeitos (`sfx`) com fades e loudness no MP4 via mediabunny | Seção 4.3, critérios de aceite; teste automatizado confere duração e presença da trilha | Planejado (30.09) |
| 9 | Música: gerada localmente ou do usuário, com ducking | Voz 12 dB acima da música; loudness -16 LUFS ±1 | Recomendação nova |
| 10 | Comparar alinhadores (Whisper+ordem x forced aligner permissivo) com a verdade do passo 5 | Troca só se p95 < 100 ms e a dependência for aceita | Recomendação nova |
| 11 | Interface de correção manual de palavras | Edição persiste e sobrevive à regeração do mesmo texto | Recomendação nova |

Ordem sugerida: 1, 2 e 3 melhoram o "natural" sem dependência nova e **podem mudar o parecer do PO antes de qualquer troca de motor**; 5 e 7 dependem da pessoa; 8 destrava o áudio no MP4 independentemente da voz.
