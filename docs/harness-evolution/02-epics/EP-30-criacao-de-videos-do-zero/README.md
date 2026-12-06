---
id: EP-30
titulo: "Criacao de videos do zero: animacao de conteudo no estilo dos reels de referencia"
prioridade: P1
status: em-andamento
depende: [EP-24, EP-27]
tags: [harness-evolution, epico, video, motion, referencias]
---

# EP-30: Criacao de videos do zero

[Voltar ao indice](../../00-index.md)

Status: **em andamento** (2026-12-03): historias 30.01 a 30.08 aceitas, marco 1 (video mudo) entregue. O backlog restante foi reescrito pelo plano **Motion 2.0** (fases F0 a F7, aprovado em 2026-12-03): 30.09 a 30.19 estao planejadas, exceto a 30.14 (F0, em andamento na branch `fix/ep-30-f0-approval`) e a 30.13 (bloqueada pela EP-27.10). Planejado em 2026-12-02. As referencias foram estudadas ([relatorio](../../../../projects/harness-leca/context/ep30-visual-references.md)). A decisao de 2026-11-28 (esperar o EP-28 e pesquisar referencias) esta cumprida; a pessoa pediu para comecar.

Documentos do Motion 2.0 (plano, contratos, arquitetura, auditoria, motion design, voz e audio, benchmark): `docs/features/video-do-zero/motion-2/` (hoje na branch `feat/ep-30-01-contrato-cenas`; o caminho vale apos o merge). Ponto de partida: `docs/features/video-do-zero/motion-2/motion-2-implementation-plan.md`.

## Objetivo
Criar videos curtos que nao partem de uma gravacao, como os conteudos animados que circulam no Instagram, pedindo pelo chat: roteiro, cenas, texto animado, imagens, musica e voz, com aprovacao antes de qualquer saida. A base e o motion do Atelier ([EP-24](../EP-24-motion-design/README.md)), que ja anima telas e exporta video, e a composicao, a conferencia e a aprovacao da [EP-27](../EP-27-edicao-video-gravado/README.md).

## Decisao do usuario (2026-11-28)
Ficou para depois do EP-28. Antes de escrever historias, **pesquisar mais conteudos no Instagram para replicar** o estilo.

## Decisoes de 2026-12-03
O plano Motion 2.0 seguiu depois que a pessoa respondeu "seguir". As decisoes abaixo (D1 a D4, D7, loudness e piso de fonte) foram **recomendacoes do agente**, adotadas sem que a pessoa comentasse cada uma:
- **D1:** zonas seguras do Reels comecam com topo de 220 px e base de 480 px em 1080x1920; ajustar depois de ver no celular.
- **D2:** criar `video-scenes@2` e `video-script@2` com adaptador do `@1`; sem migracao destrutiva.
- **D3:** emenda ao ADR-018: easings `linear()` e `steps()`; novas propriedades `letter-spacing`, `text-shadow`, `filter`, `mask-position`, `background-position`; bytes medidos sem indentacao.
- **D4:** musica so de arquivo da pessoa ou CC0 com licenca registrada; nunca no repositorio.
- **D7:** voz externa paga fora do MVP.
- Loudness -16 LUFS (alinha com o verificador da EP-27).
- Piso de fonte 44 px.
- **Em aberto:** D8 (quem faz o teste cego: em 2026-12-03 a pessoa avaliou sozinha e aceitou assim por hora).
- **D5 aprovada (2026-12-03):** motores de voz em Python numa venv isolada.
- **D6 respondida (2026-12-03):** o repositorio sera open source; o que for criado com ele (ex.: reel para Instagram) tem uso comercial.

O que a pessoa disse de fato:
- Aprovou o visual do prototipo de 20 s como alvo da F3 ("e isso ai, ja melhorou muito").
- Disse que o video da F1 parecia igual ao anterior.
- Disse que a voz SAPI atual ficou bem mecanica.
- "Rarnes" para Harness esta correto, pendente de validacao por audicao.
- Voz externa (Edge/Azure) nao esta autorizada.

## Plano de pesquisa de referencias
Replicar o **estilo** (ritmo, tipo de cena, texto na tela, transicoes), nunca copiar o conteudo de outras pessoas.

1. **Quem escolhe:** o usuario envia 5 a 10 links ou arquivos de videos que quer replicar, de preferencia de formatos diferentes (texto animado, infografico, explicacao com imagens, tela de app).
2. **Como analisar:** por video, anotar duracao, numero de cenas, ritmo de troca, tipografia, cores, uso de movimento, musica e voz. A EP-27.10 ja preve extrair numeros de estilo de referencias.
3. **O que o agente nao faz:** raspar o Instagram em massa, baixar conteudo sem o usuario indicar, nem republicar material de terceiros. Baixar um video para estudo so por pedido do usuario e respeitando os termos da plataforma (ferramenta opcional `yt-dlp`, ja no doctor).
4. **Resultado da pesquisa:** um relatorio de padroes (quantos formatos, o que se repete) e uma lista de blocos reaproveitaveis (titulo animado, lista, contagem, comparacao, citacao).

## Historias
| ID | Historia | Prioridade | Depende de | Fase |
|---|---|---|---|---|
| [30.01](30.01-adr-e-contrato-de-cenas.md) | ADR-023 e contrato `video-scenes@1` | P1 | EP-24.01 | base |
| [30.02](30.02-perfil-de-estilo.md) | Perfil de estilo e preset `editorial` | P1 | 30.01 | base |
| [30.03](30.03-blocos-animados-lote-1.md) | Blocos animados, lote 1 (5 blocos) | P1 | 30.01, 30.02 | base |
| [30.04](30.04-compilador-de-cenas.md) | Compilador: cenas para tela do Atelier e motion@1 | P1 | 30.01 a 30.03 | base |
| [30.05](30.05-roteiro-para-cenas-pelo-agente.md) | Roteiro e cenas pelo agente, com aprovacao | P1 | 30.04, EP-24.04 | base |
| [30.06](30.06-primeiro-video-mudo.md) | **Marco 1:** primeiro video do zero, sem som, em MP4 | P1 | 30.05, EP-24.05 | base |
| [30.07](30.07-spike-de-audio.md) | Spike: voz, efeitos e musica (ADR-024) | P1 | 30.06 | base |
| [30.08](30.08-sincronia-palavra-a-palavra.md) | Legenda cinetica sincronizada com a voz | P1 | 30.07, EP-27.04 | base |
| [30.14](30.14-f0-vinculo-de-aprovacao.md) | Vinculo de aprovacao: texto da cena igual ao aprovado (em andamento) | P0 | 30.05, 30.06 | F0 |
| [30.15](30.15-f1-piso-tipografico-zonas-seguras-e-permanencia.md) | Piso tipografico, zonas seguras, permanencia e saida, lint L1-L7, emenda ADR-018 | P0 | 30.14 | F1 |
| [30.16](30.16-f2-narracao-separada-da-legenda.md) | `video-script@2`: narracao separada, voz normalizada, legenda por span, `timing@1` | P0 | 30.14 | F2 |
| [30.09](30.09-exportar-motion-com-audio.md) | Som no MP4 (voz e efeitos) | P0 | 30.07, 30.08, 30.16 | F4a |
| [30.17](30.17-f3-video-scenes-v2-receitas-e-layout.md) | `video-scenes@2`, adaptador `@1`, layouts, 14 receitas, lint de DOM | P1 | 30.15, 30.16 | F3 |
| [30.18](30.18-f4b-musica.md) | Musica com ducking, fades e licenca registrada | P1 | 30.09, 30.16 | F4b |
| [30.19](30.19-f5-motor-de-voz-e-alinhamento.md) | Adaptador de voz, teste cego, verdade de campo (ADR-024) | P1 | 30.16 | F5 |
| [30.20](30.20-narracao-e-musica-no-app.md) | Narracao e musica no app (rotas, agente e tela de exportacao) | P0 | 30.09, 30.18, 30.19 | F5 |
| [30.21](30.21-elementos-que-ilustram-a-fala.md) | Cenas com elementos que ilustram a fala | P0 | 30.17, 30.20 | F6 |
| [30.22](30.22-editar-cena-sem-o-chat.md) | Fase A do Atelie de video: editar cena sem o chat | P0 | 30.12, 30.21 | F7 |
| [30.23](30.23-ajuste-direto-no-preview.md) | Fase B do Atelie de video: ajustar no preview | P1 | 30.22 | F7 |
| [30.24](30.24-componentes-de-video.md) | Fase C do Atelie de video: componentes reutilizaveis | P1 | 30.22, 30.23 | F7 |
| [30.25](30.25-biblioteca-versionada-de-componentes.md) | Biblioteca versionada de componentes (global e por projeto, todos os motores) | P1 | 30.24 | F7 |
| [30.26](30.26-faixas-de-audio-do-video.md) | Faixas de áudio do vídeo (voz, efeitos, música, volumes, escuta) — fase D do Ateliê (implementada) | P1 | 30.22 | F7 |
| [30.10](30.10-blocos-animados-lote-2.md) | Blocos novos como receitas e templates (6 blocos) | P1 | 30.17 | F6 |
| [30.11](30.11-transicoes-de-camera.md) | Transicoes como valores de `transition_in` no `@2` | P1 | 30.17 | F6 |
| [30.12](30.12-painel-de-cenas.md) | Editor no Atelier: painel de cenas, rotas, overrides, audio, portoes A2 e A3 | P2 | 30.17, 30.09 | F7 |
| [30.13](30.13-perfil-de-estilo-por-referencias.md) | Perfil de estilo por referencias da pessoa (bloqueada) | P3 | 30.06, EP-27.10 | bloqueada |

## Ordem (Motion 2.0)
- 30.01 a 30.08: base, aceita (video mudo e voz com sincronia).
- **Marco "melhora perceptivel":** F0 + F1 + F2 + F4a (30.14, 30.15, 30.16, 30.09), medido pelo benchmark de 20 s (B0, motor atual, contra B1, com avaliacao humana e aceite da pessoa; `motion-2-quality-benchmark.md`). Um MP4 exportado, sozinho, nao e aprovacao.
- F1 (30.15) e F2 (30.16) andam em paralelo, em worktrees separados (blocos e perfil numa, roteiro e voz na outra), depois da F0.
- Depois do marco: F3 (30.17) abre o `@2`; F4b (30.18) e F5 (30.19) dependem da F2/F4a; F6 (30.10, 30.11) e F7 (30.12) dependem da F3.
- 30.13 fica bloqueada ate a EP-27.10 ter codigo.
- Em toda fase: a suite `tests/video-*` continua verde e o compilador continua deterministico. A partir da F3, o primeiro video `@1` recompilado sai byte a byte igual.

## Decisao tecnica
O video e uma lista de cenas (`video-scenes@1`) compilada para uma tela comum do Atelier mais um `.motion.json`. Assim o player, o historico e a exportacao do EP-24 funcionam sem mudanca. Teto herdado do ADR-018: 60 s e 200 trilhas por tela; o compilador diz qual cena estoura.

## Reaproveita
- Motion do Atelier: timeline declarativa, player, ferramentas do agente e exportacao ([ADR-018](../../03-decisions/ADR-018-motion-timeline-format.md)).
- Composicao, legenda, conferencia e aprovacao por arquivo da EP-27 ([ADR-021](../../03-decisions/ADR-021-recorded-video-editing.md)).
- Destinos e formatos da EP-28.01.

## O que ainda nao existe
| Necessidade | Situacao |
|---|---|
| Roteiro e divisao em cenas | Historias 30.01 e 30.05 |
| Biblioteca de blocos animados (titulo, lista, contagem) | Historias 30.03 e 30.10 |
| Imagens e videos de apoio | Sem origem definida (banco gratuito, geracao por IA, arquivos do usuario); direitos de uso a decidir |
| Voz e musica | Spike 30.07 (ADR-024): gravar a propria voz, voz sintetica ou so musica; licenca |
| Exportar o motion com som | Historia 30.09; o motion hoje exporta sem audio (EP-24 deixou audio fora) |

## Regras
- Nada e publicado, enviado ou aprovado sem a pessoa.
- Conteudo de terceiros so como estudo de estilo, nunca republicado.
- Servico pago ou de terceiros so com consentimento explicito e segredo no cofre existente.
